// What people say about the diner, about anything at all, and to each other. One line each: Chinese | English.
// Words in {braces} are filled in by talk.js, which also knows when each block fits.
(function (g) {
  const DINER = {
    // ---- What the speaker is doing right now ----
    pass: `
这家店闻起来，比我住的地方看起来还好。 | This place smells better than my place looks.
我不饿。……我的肚子说我在撒谎。 | I'm not hungry. ... My stomach says I'm lying.
我只是路过。每天路过三次而已。 | I'm just passing by. Three times a day.
等发了工钱，第一件事就是来这里坐下。 | First thing I'm doing on payday is sitting down in there.
刚在前面那条街就闻到了，一路跟着味道走过来的。 | I caught the smell a street away and followed it here.
老板，今天门口的风都是香的。 | Boss, even the wind outside your door smells good today.
昨天有人从这里出来，一边走一边笑，我就记住这家了。 | Yesterday somebody walked out of here smiling to themselves. I remembered the place.
我减肥，别招呼我。……你怎么不多招呼两句？ | I'm on a diet, don't tempt me. ... Why aren't you tempting me?
从窗外看里面的人吃饭，像看一部很好的电影。 | Watching people eat through that window is like watching a very good film.
我朋友说在这里吃过一顿，回去给锅子道了歉。 | My friend ate here once, went home and apologised to his own pots.
不进去了，我鞋上都是沙，怕弄脏你的地。 | I won't come in. My shoes are full of sand and your floor looks clean.
这条街从前可没这么热闹，都是开了这家店以后的事。 | This street was never this lively before the diner opened.
我赶时间！真的赶时间！……还有位子吗？ | I'm in a hurry! A real hurry! ... Is there a table?
里头那位吃得真慢，换我三口就没了。 | That one inside eats so slowly. I'd be done in three bites.
老板，你认得我吗？我是上次在门口犹豫了二十分钟的那个。 | Remember me, boss? I'm the one who stood at your door for twenty minutes making up my mind.
听说进去的人出来都会多系松一格皮带。 | I hear everyone who goes in comes out one belt hole looser.
我在跟自己打赌：能不能走过这家店不停下。好，输了。 | I bet myself I could walk past this place without stopping. Well. I lost.
门口这块地砖被踩得最亮，你说为什么？ | This paving stone is the shiniest on the street. Guess why.
@dawn 赶早班，闻一下就走，下班再来。 | Off to the early shift. One sniff and I'm gone. I'll be back after work.
@dawn 一大早就这么香，这条街今天开了个好头。 | Smells this good so early. The street's off to a good start.
@day 午休只有半小时，我在算排队来不来得及。 | I've only got half an hour for lunch. Working out if the queue's worth it.
@dusk 收工路过，脚自己就往这边拐了。 | Walking home from work and my feet just turned this way.
@night 这么晚还亮着灯，我就放心回家了。 | Lights still on this late. Now I can walk home easy.
@night 我在巡夜，顺便巡一下你家的香味。 | I'm on night patrol. Patrolling your smells while I'm at it.
`,
    queue: `
排队的时候我最会思考了，已经想通两件人生大事。 | I do my best thinking in queues. I've settled two of life's big questions already.
没事，好饭不怕等。我怕。但是饭不怕。 | Good food is worth waiting for. That's what I keep telling my knees.
前面那位别磨蹭啦，我看见你偷偷回头闻了。 | Come on, you in front. I saw you lean in for a sniff.
我是第一次排队排得这么开心。先别问我第几分钟。 | I've never enjoyed a queue so much. Ask me again in five minutes.
排在我后面的人很多，我突然觉得自己很成功。 | There are people queueing behind me. I suddenly feel very successful.
站着也能消化一下上一顿。 | Standing here helps me digest the last meal.
要是现在走，前面的时间就白等了。这就是人生。 | If I leave now, all that waiting was for nothing. Story of my life.
老板，能不能先发个勺子？我想有点参与感。 | Boss, could I have a spoon while I wait? I'd like to feel involved.
我数过了，从这里到门口是十一步，我可以走得很快。 | I've counted. Eleven steps from here to the door. I can do them very fast.
有没有人想听笑话？没有？那我讲了。 | Would anyone like to hear a joke? No? Here it comes.
你们慢慢吃！……我是客气，请快一点。 | Take your time in there! ... I'm being polite. Please hurry.
我替朋友占位子，朋友也叫我，所以是两份。 | I'm holding a place for a friend. The friend is also me. So that's two portions.
@dawn 一大早就排队，我是不是太爱这里了？ | Queueing this early. Do I love this place too much?
@dusk 排在我前面的都是刚下班的，大家脸上都写着饿。 | Everyone ahead of me just got off work. You can read hungry on every face.
@night 半夜还来排队的人，都是真心的。 | Anyone queueing at midnight really means it.
`,
    inside: `
都没位子啦？我站着也行，靠墙吃我很有经验。 | No tables? I can stand. I'm experienced at eating against a wall.
我就站在这里，不挡路，只是眼神比较热烈。 | I'll just stand here. I'm not in the way. I'm only staring a bit.
那位大哥盘子空了，还在舔勺子，这算不算占座？ | That fellow's plate is empty and he's still licking the spoon. Does that count as using the table?
我刚刚差一步就坐到了，就差一步！ | I was one step away from that table. One step!
再等一会儿，我就要爱上这根柱子了。 | Any longer and I'll fall in love with this wall.
老板，加张桌子吧，我可以自己搬。 | Boss, add a table. I'll carry it in myself.
肚子在唱歌，已经唱到第三段了。 | My stomach's singing. We're on the third verse.
看别人吃饭，是最残酷的一种等待。 | Watching other people eat is the cruellest kind of waiting.
有人要走了吗？没有？我只是问问。再问一次。 | Is anyone leaving? No? Just asking. Asking again.
腿好酸。心也酸。只有嘴巴在流口水。 | My legs ache. My heart aches. Only my mouth is having fun.
`,
    think: `
让我想想……不要催我，这是今天最重要的决定。 | Let me think... Don't rush me. This is today's most important decision.
都想吃。能不能每样来一口？ | I want everything. Can I have one bite of each?
隔壁桌点的是什么？我要一样的。不，再想想。 | What's that table having? I'll take the same. No, wait.
我每次都说要试新的，每次都点一样的。 | Every time I say I'll try something new. Every time I order the same.
菜单不长，可是我的饥饿很长。 | The menu's short, but my hunger is long.
老板，如果是你，你会点哪个？……你犹豫了。 | Boss, what would you order? ... You hesitated.
我闭上眼睛指一个，指到的是盐罐。再来。 | I closed my eyes and pointed. I got the salt shaker. Going again.
嗯，今天的心情适合喝点热的。 | Hmm. Today's mood calls for something hot.
点菜跟写信一样，第一句最难。 | Ordering is like writing a letter. The first line is the hardest.
等等，我在跟胃开会，它要求表决。 | One moment, I'm in a meeting with my stomach. It wants a vote.
我不挑，好吃就行。这算不算很挑？ | I'm not fussy, as long as it's good. Is that fussy?
坐下的感觉真好，光是坐下，就值一半了。 | It's so good to sit down. That alone is worth half the price.
`,
    cook: `
我点的「{dish}」，听名字就很会照顾人。 | I ordered the “{dish}”. Sounds like a dish that takes care of you.
「{dish}」……光是念出来就饿了。「{dish}」。 | “{dish}”... I get hungry just saying it. “{dish}”.
锅里那个声音，是不是我的「{dish}」？ | That sizzling, is that my “{dish}”?
不急，慢慢煮，我可以先吃空气，空气也很香。 | No rush. I'll have some of the air first. The air's delicious too.
我把勺子擦了三遍，它已经准备好了，我也是。 | I've polished my spoon three times. It's ready. So am I.
等菜的时候时间会变长，这是科学。 | Time stretches while you wait for food. That's science.
你听，厨房在唱歌，我点的那首应该快到了。 | Listen, the kitchen's singing. I think my song's up next.
上次我等一碗汤等到睡着，醒来汤在，被子也在。好店。 | I once fell asleep waiting for soup. Woke up to soup and a blanket. Good place, that was.
老板，偷偷告诉我，还有几分钟？我不会生气，我只是会叹气。 | Boss, just between us, how long? I won't get angry. I'll only sigh.
桌子我已经擦好了，餐巾也折成了一只鸟，请看。 | I've wiped the table and folded my napkin into a bird. Look.
@day,dusk,night 为了「{dish}」，我今天早饭都没吃。好吧，只吃了一点。 | I skipped breakfast for the “{dish}”. All right, I had a small one.
我旁边这桌的味道一直飘过来，这是一种攻击。 | The smell from the next table keeps drifting over. This is an attack.
`,
    late: `
老板……我的「{dish}」是不是去旅行了？ | Boss... has my “{dish}” gone travelling?
我已经开始跟盐罐聊天了，它人不错。 | I've started talking to the salt shaker. Nice fellow.
等到现在，我都快成这里的装潢了。 | I've waited so long I'm part of the decor.
再不来，我就要把菜单吃了。菜单是铁的，我也吃。 | If it doesn't come soon I'll eat the menu. It's made of tin. I'll manage.
我进来的时候胡子还没这么长。 | My beard wasn't this long when I came in.
我没有生气。这是我的眉毛自己在动。 | I'm not angry. My eyebrows are doing this by themselves.
是不是应该先去种菜，我现在去种还来得及吗？ | Are they still growing the vegetables? Should I go and help?
下次我带个枕头来。 | Next time I'm bringing a pillow.
`,
    eat: `
唔嗯嗯……（嘴里都是，等我一下） | Mmmf mm... (Mouth full. One second.)
别跟我说话，我正在跟这一口道别。 | Don't talk to me. I'm saying goodbye to this bite.
这汤有点像小时候，不是味道，是温度。 | This reminds me of being little. Not the taste. The warmth.
我决定了，最后一口要留到最后。 | I've decided to save the last bite for last.
碗底有字吗？让我把它吃完看看。 | Is there something written at the bottom of the bowl? Let me finish and find out.
吃着吃着，就忘了外面是末日。 | Halfway through I forgot the world had ended.
我吃饭不说话的。除了这句。还有这句。 | I never talk while I eat. Except for that. And this.
老板，「{dish}」是谁想出来的？我想跟他握手。 | Boss, who came up with the “{dish}”? I'd like to shake their hand.
一口给身体，一口给灵魂，再一口……给嘴巴。 | One bite for the body, one for the soul, and one more... just because.
慢慢吃，慢慢吃。我在跟自己说。 | Slowly, slowly. I'm talking to myself.
@dawn 早上吃这么好，今天一定会顺。 | Eating this well in the morning. Today's bound to go right.
@day 午饭吃饱，下午干活都有力气。 | A full lunch. I'll have strength for the whole afternoon.
@dusk 一天的累，一口就化了。 | A whole day's tiredness, gone in one bite.
@night 宵夜不算热量，月亮说的。 | Late-night food has no calories. The moon said so.
`,
    love: `
「{dish}」！老板，请让我先静静地感动十秒。 | The “{dish}”! Boss, give me ten seconds to be quietly moved.
好吃到我的耳朵动了。你看，动了。 | It's so good my ears are wiggling. Look. They wiggled.
我想把这一碗介绍给我所有的亲戚，包括不熟的。 | I want to introduce this bowl to all my relatives, even the distant ones.
这个味道，我可以走三天的路来吃，走四天也行。 | I'd walk three days for this. Four, if I had to.
刚刚那一口，我看见了大海，我明明没看过大海。 | That last bite, I saw the sea. I've never even seen the sea.
厨师在哪？我要给他写一封很长的信，错字很多的那种。 | Where's the cook? I'm going to write them a long letter, full of spelling mistakes.
我宣布，今天是好日子，从这一口开始算。 | I declare today a good day, starting from this bite.
太好吃了，气死我了，我以前吃的都是什么？ | It's so good I'm angry. What have I been eating all my life?
碗给我留着，我还没舔完。 | Leave the bowl. I'm not done licking it.
眼睛有点热，不是哭，是汤的蒸汽。 | My eyes are a bit warm. I'm not crying. It's the steam.
`,
    bad: `
嗯……很有想法。真的，很有想法。 | Hmm... it's got ideas. It really does have ideas.
「{dish}」……它是不是在跟我赌气？ | This “{dish}”... is it cross with me?
我尝到了努力。也尝到了一点锅底。 | I can taste the effort. I can also taste some of the pan.
没关系，我的舌头已经学会了原谅。 | It's all right. My tongue has learned to forgive.
老板，厨师今天是不是心情不好？我懂的。 | Boss, is the cook having a bad day? I understand.
可以吃。这三个字，我说得很用力。 | It's edible. It took me some effort to say that.
如果多练几次，它会是一道好菜。现在它是一道菜。 | With practice this will be a good dish. Right now it's a dish.
我把它推到左边，又推到右边，它还是在那里。 | I've pushed it to the left. I've pushed it to the right. It's still there.
`,
    pay: `
「{dish}」，{price} 金币。让我数数，一枚，两枚，这枚有点弯。 | “{dish}”, {price} gold. Let me count. One, two, this one's a bit bent.
钱包轻了，人也轻了，只有肚子重了。 | Lighter wallet, lighter heart, heavier stomach.
不用找……哦，刚好啊。那没事了。 | Keep the chan... oh, that's the exact amount. Never mind.
记得算我的账，不要算我旁边打呼那位的。 | Just my bill, please. Not the one for the fellow snoring next to me.
可以用故事付账吗？不行？那还是金币吧。 | Can I pay with a story? No? Gold it is, then.
付钱的时候我一般会心痛，今天没有，奇怪。 | Paying usually hurts. Today it didn't. Strange.
我在口袋里找到三颗纽扣、半块糖，还有够付账的钱，太好了。 | In my pocket: three buttons, half a sweet, and just enough for the bill. Phew.
这是我最后几枚金币，花在这里，不可惜。 | These are my last coins. Spending them here is no waste.
`,
    leave: `
走了走了，再不走我就要点第二份了。 | I'm off, I'm off. If I stay I'll order seconds.
吃饱了，世界看起来都圆了一点。 | I'm full. The whole world looks a little rounder.
下次我带我妈来，她不相信我说的。 | I'm bringing my mother next time. She doesn't believe me.
外面的沙子还是一样，可是我不一样了。 | The sand out here is the same. I'm not.
走慢一点，让它在肚子里多待一会儿。 | I'll walk slowly. Let it settle in.
明天见。明天我是说……晚上。 | See you tomorrow. By tomorrow I mean... tonight.
我把椅子推回去了，我妈教的。 | I pushed my chair back in. Mum raised me right.
啊，忘了拿帽子。……哦，在头上。 | Ah, I forgot my hat. ... Oh. It's on my head.
`,
    angry: `
哼。我走了。不要拦我。……怎么没人拦我？ | Hmph. I'm leaving. Don't try to stop me. ... Why is nobody stopping me?
我要写一封很凶的信，等我找到笔。 | I'm going to write a very stern letter. As soon as I find a pen.
肚子空着来，肚子空着走，只有脾气是满的。 | Came with an empty stomach, leaving with an empty stomach. Only my temper is full.
下次再来，我会……还是会来的，可恶。 | Next time I come back I'll... I will come back. Damn it.
别理我，我去踢一会儿石头。 | Leave me alone. I'm going to go and kick a stone.
今天的星座说会失望，还真准。 | My horoscope said I'd be disappointed. It was spot on.
`,
    dark: `
我不要「好吃」，我要「难忘」。 | I don't want “tasty”. I want “unforgettable”.
请把火开大一点，再大一点，对，让它明白自己是谁。 | Turn up the heat. More. Yes. Let it find out what it really is.
可惜，这里太干净了。不过，锅底有潜力。 | Pity, it's so clean in here. The bottom of that pot has potential, though.
毒？朋友，那叫层次。 | Poison? My friend, we call that depth.
我闻到了一丝危险。……哦，是隔壁桌的袜子。 | I smell danger. ... Oh. It's the socks at the next table.
给我最黑的那一道。黑到看不见盘子的那种。 | Give me your darkest dish. So dark I can't see the plate.
我的舌头去过地狱，那里的服务也不错。 | My tongue has been to hell. The service was quite good.
苔藓、焦糖、一点点绝望，完美的平衡。 | Moss, caramel, a hint of despair. Perfect balance.
`,
    // ---- The diner as it is now ----
    open: `
{title}？名字很大，不过香味撑得起来。 | {title}? Big words. But the smell can back them up.
菜单上那道「{dish}」，我昨晚做梦都梦到了。 | That “{dish}” on the menu, I dreamed about it last night.
「{dish}」卖 {price} 金币？我算算……少买一双袜子就行。 | {price} gold for the “{dish}”? Let me see... I can live without new socks.
有人跟我说，来这里一定要点「{dish}」，说完他就走了，像个高人。 | Someone told me: “Order the {dish}.” Then he walked off, like a wise man in a story.
我跟朋友吵了一架，就为了「{dish}」该先喝汤还是先吃料。 | I fell out with a friend over the “{dish}”. Which part do you eat first?
我给我的狗取名叫「{dish}」，它很满意。 | I named my dog “{dish}”. He's very pleased.
隔壁镇有人学做「{dish}」，听说把屋顶学没了。 | Someone in the next town tried to copy the “{dish}”. I hear they no longer have a roof.
如果只能再吃一道菜，我选「{dish}」。如果能吃两道，我选两份。 | If I could eat only one more dish, I'd pick the “{dish}”. If two, I'd have it twice.
「{dish}」这名字是谁取的？听起来像一首歌。 | Who named the “{dish}”? It sounds like a song.
我把「{dish}」写进遗嘱了，写的是：先让我吃完。 | I put the “{dish}” in my will. It says: let me finish it first.
老板，「{dish}」能不能打包？我想在路上闻。 | Boss, can I get the “{dish}” to go? I want to smell it on the road.
我外婆听说有「{dish}」，拐杖一扔就出门了。 | When my granny heard about the “{dish}”, she threw away her walking stick and went out.
`,
    small: `
地方不大，可是大家的手肘都认识了。 | It's a small place. All our elbows know each other now.
小店好，喊一声，全店都回头。 | I like small places. Say one word and the whole room turns round.
现在来还能抢到位子，以后就难说了，趁早混个脸熟。 | You can still get a table here now. I'm making sure they know my face before that changes.
我喜欢小店，端菜的不用跑，菜不会累。 | Small diners are good. The food doesn't get tired on the way to you.
`,
    large: `
这店现在这么大，我刚刚差点在里面露营。 | This place is so big now I nearly set up camp in it.
从这头走到那头，刚好够消化一碗汤。 | Walking from one end to the other is just enough to digest a bowl of soup.
我还记得这里只有几张桌子的时候。真的，我那时候就看好你。 | I remember when this place had only a few tables. I believed in you even then.
这么大的店，扫地的人一定有很多心事。 | Whoever sweeps a floor this size must do a lot of thinking.
`,
    famous: `
三座城以外都有人知道这家店，有个人连名字都念错了，还是找来了。 | They know this place three cities away. One man had the name all wrong and still found it.
在这里吃过饭，回去可以讲一个月。 | Eat here once and you can talk about it for a month.
听说有人专门画了一张地图，上面只有这家店。 | I hear somebody drew a map with nothing on it but this diner.
老板，给我签个名吧，签在勺子上。 | Boss, could I have your autograph? On this spoon, please.
我跟人说我认识这里的老板，算吗？我们现在在说话。 | I tell people I know the boss here. That counts, right? We're talking now.
`,
    young: `
新开的？那我算老客人了吧，都来看两次了。 | New place? Then I'm a regular. I've looked at it twice.
刚开张不容易，慢慢来，锅会越用越香。 | Starting out is hard. Take your time. Pots get better with use.
没什么人知道这里，嘘，先别告诉别人。 | Hardly anyone knows this place yet. Shh, let's keep it that way.
新店有新店的好，椅子都还没被坐出脾气。 | New places are nice. The chairs haven't developed a temper yet.
`,
    crowd: `
排这么长？前面是在发金子，还是在发汤？ | What a queue! Are they handing out gold up there, or soup?
看到排队我就排了，排了才问在排什么。 | I saw a queue, so I joined it. Then I asked what it was for.
这队伍里有一个人已经睡着了，大家还推着他往前走。 | Someone in that queue is asleep. The others just keep moving them along.
有人在队伍里交到了女朋友，有人在队伍里分了手，都在同一条。 | One couple met in that queue. Another broke up in it. Same queue.
`,
    quiet: `
现在人少，正好，可以听见锅在想事情。 | It's quiet now. Good. You can hear the pots thinking.
难得清静，老板你也坐一会儿吧。 | Nice and quiet for once. Sit down a minute, boss.
没人排队？那我是不是走进了平行世界？ | No queue? Have I walked into a parallel world?
`,
    dirty: `
桌上那几个盘子，已经开始跟苍蝇做朋友了。 | Those plates on the table are making friends with the flies.
有几张桌子还没收，不如我帮你舔干净？开玩笑的。……要吗？ | Some tables still need clearing. Want me to lick them clean? I'm joking. ... Do you?
空盘子多，说明好吃。收得慢，说明……大家都很有感情。 | Lots of empty plates means the food's good. Leaving them there means... everyone's very attached to them.
那堆碗快比我高了，它们在盖楼吗？ | That stack of bowls is nearly taller than me. Are they building something?
`,
    waiter: `
{waiter}刚才对我笑了一下，我现在走路都带风。 | {waiter} smiled at me just now. I've been walking on air ever since.
{waiter}一次能端几个盘子？我数过，我不信我数的。 | How many plates can {waiter} carry at once? I counted. I don't believe my count.
我问{waiter}今天推荐什么，回答是“先坐下”。很有道理。 | I asked {waiter} what's good today. The answer was “Sit down first.” Wise words.
{waiter}记得我爱坐哪里，我妈都不记得。 | {waiter} remembers where I like to sit. Even my mother doesn't.
老板，给{waiter}放一天假吧，那双鞋已经在求救了。 | Boss, give {waiter} a day off. Those shoes are calling for help.
`,
    chef: `
{chef}颠锅的样子，像在跟火谈判。 | The way {chef} tosses a pan looks like negotiating with the fire.
有人看见{chef}半夜跟汤说晚安。 | Somebody saw {chef} saying goodnight to the soup.
{chef}尝味道的时候闭着眼睛，我就知道稳了。 | {chef} closes both eyes to taste. That's how I know we're in good hands.
听说{chef}能闻出隔壁镇在煮什么。 | They say {chef} can smell what the next town is cooking.
{chef}切菜的节奏，我拿来当摇篮曲。 | I use the sound of {chef} chopping as a lullaby.
`,
    alone: `
老板，你一个人又煮又端又收钱？你是不是有四只手？ | You cook, you serve and you take the money, all alone? How many hands have you got, boss?
一个人顾一家店，最辛苦的是没人听你抱怨。来，跟我说。 | The hardest part of running a place alone is nobody to complain to. Go on, tell me.
老板跑来跑去的，比我看过的戏都精彩。 | Watching the boss run back and forth is better than any play I've seen.
`,
    shut: `
关门了？我站在这里等，等到地老天荒，或者等到开门。 | Closed? I'll wait here till the end of time, or till you open.
我对着关掉的店闻了五分钟，还是有一点香。 | I've been sniffing a closed diner for five minutes. There's still a little left.
厨房空了？那我的心也空了。 | The kitchen's empty? Then so is my heart.
`,
    // ---- Time of day (the light on the street) ----
    dawn: `
太阳刚醒，我还没醒，我们今天谁先？ | The sun just woke up. I haven't. Which one of us is ahead today?
早上的风最干净，还没被人叹过气。 | Morning wind is the cleanest. Nobody's sighed into it yet.
这么早起来的，不是勤劳，就是还没睡。我是第二种。 | Up this early you're either hard-working or you never went to bed. I'm the second kind.
天亮的那一下，连废铁都像金子。 | Right when the light comes up, even scrap looks like gold.
早。这个字今天第一次用，送你了。 | Morning. First time I've used that word today. It's yours.
早餐还没好也没关系，我先闻着。 | Breakfast isn't ready? That's fine. I'll start by smelling it.
露水把我的帽子打湿了，我就当是洗过了。 | The dew soaked my hat. I'm counting that as a wash.
天刚亮的时候最安静，连乌鸦都还在打哈欠。 | First light is the quietest time. Even the crows are still yawning.
早上的第一口热汤，像有人从里面给你盖了被子。 | The first hot soup of the morning is like someone tucking you in from the inside.
刚开门就有香味飘出来，你们几点起来的？ | It smells good already and you've only just opened. What time do you people get up?
晨雾还没散，我差点跟路灯握手。 | The morning fog hasn't lifted. I nearly shook hands with a lamp post.
天一亮，昨天的倒霉事就算过去了。规矩是这样的。 | Once it's light, yesterday's bad luck is over. That's the rule.
鸡还没叫，我的肚子先叫了。 | The rooster hasn't crowed yet. My stomach beat it to it.
`,
    day: `
中午的影子最短，说明它也去吃饭了。 | Shadows are shortest at noon. They've gone to lunch too.
这太阳，石头上都能煎蛋。谁有蛋？ | With this sun you could fry an egg on a rock. Who's got an egg?
大白天的，连鬼故事都没力气吓人。 | It's so bright even the ghost stories have no energy.
晒得我都要冒油了，刚好省了炒菜的。 | This heat's got me rendering fat. Saves on cooking oil.
午饭时间到了，整条街的肚子都在开会。 | Lunchtime. Every stomach on the street is in a meeting.
大中午的，连沙子都烫脚，只有这里凉快。 | At noon even the sand burns your feet. Only in here is it cool.
太阳这么大，我的影子都躲到我脚底下了。 | The sun's so strong my shadow is hiding under my feet.
上午的活干完了，下午的活还没来，这一段最适合吃饭。 | Morning work's done, afternoon work hasn't come yet. Best time to eat.
吃完午饭就想睡，这是身体在给厨师鼓掌。 | Eat lunch and you want a nap. That's your body applauding the cook.
白天人多，晚上鬼多，我还是白天来比较好。 | Lots of people by day, lots of ghosts by night. Daytime suits me.
一碗凉的东西，就能让这个中午原谅我。 | One cold bowl and this noon might forgive me.
下午三点，人最没精神，也最想吃点心。 | Three in the afternoon. Lowest energy, highest need for a snack.
`,
    dusk: `
天边那颜色，像有人打翻了番茄汤。 | The sky looks like someone knocked over the tomato soup.
到了这个钟点，每个人都突然想回家，没有家的也想。 | At this hour everybody wants to go home. Even those without one.
夕阳一出来，连吵架的人都停下来看两眼。 | When the sunset's this good, even people arguing stop for a look.
灯快亮了，我最喜欢灯亮的那一秒。 | The lamps are about to come on. That's my favourite second of the day.
太阳下班了，你也别太累。 | The sun's clocking off. Don't you work too late either.
下班了！今天的我，可以吃一顿好的了。 | Clocked off! Today's me has earned a good dinner.
天黑以前要找到吃饭的地方，这是废土第一条规矩。 | Find somewhere to eat before dark. That's the first rule of the wasteland.
家家户户开始冒烟了，这是我最喜欢的一种烟。 | Smoke from every chimney. That's my favourite kind of smoke.
晚饭吃什么，是每天最难的问题。来这里就不难了。 | What's for dinner is the hardest question of the day. Not if you come here.
太阳慢慢下去，整条街都变成了橘子的颜色。 | The sun's going down and the whole street is turning orange.
今天累坏了，还没坐下，我的腿先说谢谢。 | Worn out today. My legs said thank you before I even sat down.
远处有人在喊小孩回家吃饭，听着心里暖暖的。 | Somebody far off is calling the kids in for dinner. Warms you up just hearing it.
黄昏的风有饭菜的味道，你闻到了吗？ | The evening wind smells like cooking. Can you smell it?
`,
    night: `
夜里路过一家还亮着灯的店，比看到星星还高兴。 | Passing a diner with its lights still on beats seeing stars.
嘘，月亮在值班，别让它分心。 | Shh, the moon's on duty. Don't distract it.
晚上的废土其实很温柔，只是看不清楚而已。 | The wasteland's gentle at night. You just can't see it very well.
这么晚了还有宵夜，文明没有白费。 | Late-night food at this hour. Civilisation wasn't for nothing.
我怕黑，所以我假装是在散步，其实是在找灯。 | I'm afraid of the dark. I pretend I'm out for a stroll. Really I'm looking for lamps.
刚刚有颗星星掉下来，我帮你许了愿：明天也开门。 | A star just fell. I made a wish for you: that you'll open tomorrow too.
这个钟点还开着，老板你不睡觉的吗？ | Still open at this hour? Boss, do you ever sleep?
睡不着，出来走走，走着走着就走到这里了。 | Couldn't sleep, went for a walk, and the walk brought me here.
夜里的风会偷走热气，所以要快点吃。 | Night wind steals the heat, so eat fast.
今晚星星特别多，像谁把盐撒了一桌。 | So many stars tonight. Like someone spilled the salt all over the table.
夜班刚下，现在是我的中午。 | Just off the night shift. For me this is lunchtime.
半夜的一碗汤，比白天的三碗都香。 | One bowl at midnight beats three in the daytime.
外面黑漆漆的，只有你们这扇窗是亮的。 | It's pitch black out there. Your window's the only one lit.
吃完这碗，我就回去睡。这次是真的。 | One more bowl and I'm off to bed. Really, this time.
`,
    // ---- Things that stand in the diner or in front of it ----
    f_scrap_table: `
这张废铁桌缺了一个角，刚好放我的手肘。 | This scrap table's missing a corner. My elbow fits perfectly.
铁桌子上有人刻了字：“到此一饱”。 | Someone scratched into the iron table: “I was here, and I was full.”`,
    f_crate_table: `
木箱桌上还印着“小心轻放”，我吃饭的时候都不敢用力。 | The crate table still says “handle with care”. I hardly dare to chew.
这木箱以前装过橘子，趴下来还闻得到。 | This crate used to hold oranges. Put your nose down, you can still smell them.`,
    f_iron_booth: `
铆钉卡座坐久了，屁股上会有花纹，很时髦。 | Sit in the riveted booth long enough and you leave with a pattern. Very stylish.
我数过那个卡座有几颗铆钉，每次数出来都不一样。 | I've counted the rivets on that booth. I get a new number every time.`,
    f_velvet_booth: `
丝绒卡座！我坐下去的那一刻，以为自己有钱。 | A velvet booth! The moment I sat down I thought I was rich.
坐过丝绒座以后，我回家的凳子跟我冷战了。 | Ever since I sat in the velvet booth, my stool at home won't speak to me.`,
    f_spool: `
那张圆桌是电缆盘做的吧？以前它负责通电，现在负责通肠。 | That round table's a cable drum, isn't it? It used to carry power. Now it carries dinner.
圆桌好，坐哪里都是主位。 | Round tables are best. Every seat is the head of the table.`,
    f_hood: `
车盖桌我认得，那台车以前追过我。 | I know that car bonnet table. That car once chased me.
在车盖上吃饭，总觉得下一秒会有人按喇叭。 | Eating off a car bonnet, I keep waiting for somebody to honk.`,
    f_barrel_stove: `
油桶灶煮出来的东西，有一种江湖味。 | Food off a barrel stove tastes like it's been places.
那个油桶灶一响，半条街的胃都坐直了。 | When that barrel stove roars, half the stomachs on the street sit up straight.`,
    f_gas_range: `
两个炉头一起开的时候，像二重唱。 | Both burners going at once. It's like a duet.
我盯着那蓝火看，看着看着就不想家了。 | I watched that blue flame for a while and stopped feeling homesick.`,
    f_reactor_oven: `
那个聚变炉灶安全吗？……它刚刚对我眨了眼。 | Is that fusion stove safe? ... It just blinked at me.
用一颗小太阳来煮饭，人类终于想通了。 | Cooking dinner on a tiny sun. Humanity finally got its priorities right.`,
    f_kiln: `
窑炉旁边最暖和，我假装在看菜单，其实在烤手。 | It's warmest by the kiln. I'm pretending to read the menu. I'm really toasting my hands.
砖窑会记得每一次火，所以越老越会烤。 | A brick kiln remembers every fire. That's why the old ones cook best.`,
    f_tyre: `
那张轮胎桌软软的，我吃到一半以为自己在开车。 | That tyre table has some give. Halfway through dinner I thought I was driving.
轮胎跑了一辈子，最后停在这里，跟我一样。 | That tyre ran all its life and stopped here in the end. Same as me.`,
    f_roadsign: `
路牌桌上什么字都没有，意思大概是：别走了，坐下。 | The road sign table says nothing at all. I think it means: stop walking, sit down.
以前看到黄色路牌要减速，现在看到会流口水。 | I used to slow down for yellow signs. Now they make my mouth water.`,
    f_manhole: `
井盖都拿来当桌子了，那外面那个洞……算了，先吃。 | If the manhole cover's a table now, then the hole outside ... never mind. Dinner first.
这张井盖桌真重，地震来了我就抱住它。 | That manhole table's so heavy. If the ground shakes, I'm hugging it.`,
    f_mosaic: `
那张桌子上的花是用碎盘子拼的，碎了也能开花。 | The flower on that table is made of broken plates. So broken things can bloom.
我舍不得把盘子放上去，会挡到那朵花。 | I hate to put my plate down there. It covers the flower.`,
    f_starglobe: `
那颗玻璃球里有一片星空，我找到我家了。 | There's a whole night sky in that glass globe. I found my home in it.
我对着那颗玻璃球许了愿，里面有一颗星星眨眼了。 | I made a wish at that glass globe, and one of the stars winked.`,
    f_sakura: `
这棵樱花开得这么好，它不知道末日来过。 | That cherry tree blooms so well. Nobody told it the world ended.
有一片花瓣掉进我碗里，我舍不得吃。 | A petal fell into my bowl. I can't bring myself to eat it.`,
    f_grill: `
烧烤架那边的烟一直跟着我，它知道谁饿。 | The smoke from that grill keeps following me. It knows who's hungry.
油桶切一半就能烤肉，另一半去哪里了？ | Half an oil drum makes a grill. Where did the other half go?`,
    f_steamer: `
蒸笼一打开，那团白气比我的梦还大。 | When they open that steamer, the cloud is bigger than my dreams.
蒸笼一层一层的，像一栋住满点心的楼。 | Those steamer baskets are like a block of flats, and every floor is dumplings.`,
    f_wok: `
那口大锅的火声，跟起飞差不多。 | That big wok roars like something taking off.
菜在炒锅里翻一圈，回来就变了一个人。 | One flip in that wok and the greens come back a different person.`,
    f_fryer: `
油炸炉滋滋响的时候，全店都会安静一秒。 | When the fryer starts to sizzle, the whole room goes quiet for a second.
我问过了，鞋子不能炸。……我只是问问。 | I asked. They won't fry a shoe. ... I was only asking.`,
    f_solar: `
那面大镜子把太阳请进厨房，连房租都不收。 | That big mirror invites the sun into the kitchen and doesn't even charge rent.
我对着日烤灶整理头发，差点把眉毛烤熟。 | I fixed my hair in the solar cooker's mirror and nearly cooked my eyebrows.`,
    f_pulse: `
微波柜里紫紫的光一闪，我的牙齿就有点麻。 | When that cabinet flashes violet, my teeth go a bit numb.
它“叮”的那一声，是末日里最好听的音乐。 | The “ding” it makes is the finest music left in the world.`,
    f_neon_sign: `
那块霓虹招牌把我的脸照成绿色，我觉得挺帅。 | That neon sign turns my face green. I think it suits me.
霓虹招牌嗡嗡响，像一只吃饱了的蜜蜂。 | The neon sign hums like a well-fed bee.`,
    f_shroom_lamp: `
那盏蘑菇灯，我问过了，不能吃。 | That mushroom lamp. I asked. You can't eat it.
蘑菇灯底下，谁看起来都像童话里的人。 | Everyone looks like a fairy tale under the mushroom lamp.`,
    f_potted_moss: `
那盆苔藓比上次胖了，它是不是也偷吃？ | That pot of moss got fatter. Has it been stealing food?
我摸了摸那盆苔藓，它好像也摸了摸我。 | I petted the moss. I think it petted me back.`,
    f_rust_cat: `
那只机械招财猫一直对我招手，我已经进来三次了。 | That mechanical lucky cat keeps waving at me. I've come in three times.
铁猫的手关节该上油了，它挥得很委屈。 | That iron cat's paw needs oil. It's waving a bit miserably.`,
    f_jukebox: `
点唱机刚刚那首歌，我第一次听还有头发。 | That song on the jukebox. I still had hair the first time I heard it.
我投了一枚硬币进点唱机，它吐了回来，说这首不用钱。 | I put a coin in the jukebox and it gave it back. On the house, apparently.`,
    f_water_fountain: `
这里居然有喷泉！干净的水就这样流着，我看了好久。 | There's a fountain in here! Clean water, just flowing. I watched it for ages.
有人往喷泉里丢了许愿币，愿望是“再来一碗”。 | Somebody threw a coin in the fountain. The wish was “seconds, please”.`,
    f_fridge_display: `
展示柜的蓝光打在肉上，像在开演唱会。 | The blue light in that display makes the meat look like it's headlining a concert.
我隔着玻璃跟展示柜里的鱼对看，它先移开了目光。 | I had a staring contest with a fish in the display. It looked away first.`,
    f_aquarium: `
缸里那只水母，看久了会忘记自己有骨头。 | Watch those jellyfish long enough and you forget you have bones.
水母没有脑子，也过得很好，给了我很大的信心。 | Jellyfish have no brains and they're doing fine. It gives me hope.`,
    f_trophy_shelf: `
奖杯擦得真亮，我刚刚对着它剔了牙。 | Those trophies are so shiny I just used one to check my teeth.
那排奖杯里有没有“最佳客人奖”？我只是问问。 | Is there a “Best Customer” trophy on that shelf? Just asking.`,
    f_holo_menu: `
全息菜单飘在空中，我刚刚伸手去摸，被大家看到了。 | The menu floats in the air. I tried to touch it. Everyone saw.
全息菜单字很大，终于有人想到我们老花眼了。 | The letters on that holo-menu are huge. Finally, someone thought of us old eyes.`,
    f_carpet_rug: `
那块地毯是拼布的吧？我好像看到我以前的裤子。 | That rug's a patchwork, isn't it? I think I see my old trousers.
踩到地毯上那一下，脚趾头都笑了。 | The second I stepped on that rug, all my toes smiled.`,
    f_rug_sack: `
麻袋垫子也能当门垫，这店真会过日子。 | A sack for a doormat. This place really wastes nothing.
我在那块麻袋上蹭了三遍鞋，心里踏实了。 | I wiped my boots on that sack three times. Feels right.`,
    f_rug_tyre: `
轮胎还能编成垫子？我那辆破车有救了。 | You can braid tyres into a mat? My old wreck has a future.
圆圆的那块垫子，我转着圈看了好一会儿。 | I kept tracing circles on that round mat for ages.`,
    f_rug_flour: `
那条毯子是面粉袋缝的，闻着好像有饼香。 | That runner is sewn from flour sacks. I swear it smells of flatbread.
踩着面粉袋毯子走，脚步都轻了。 | Walking on the flour-sack runner makes my steps light.`,
    f_rug_road: `
旧路标铺在地上，我差点照着箭头走出去。 | Old road signs on the floor. I nearly followed the arrow out.
这条走道毯好认路，喝醉了也不怕。 | You can't get lost on that runner, even after a drink.`,
    f_rug_flower: `
那块花布圆毯真热闹，像我奶奶的被面。 | That round flower rug is so lively, like my gran's quilt.
花开在地上不用浇水，这个主意好。 | Flowers on the floor that need no water. Good idea.`,
    f_rug_army: `
军绿毯子一铺，我坐得都直了。 | One look at that army blanket and I sit up straight.
那条行军毯以前肯定走过很远的路。 | That field blanket has surely marched a long way.`,
    f_rug_red: `
红地毯！我今天是什么大人物吗？ | A red carpet! Am I somebody important today?
我沿着红毯走进来，自己给自己鼓了掌。 | I walked in along the red carpet and clapped for myself.`,
    f_rug_hide: `
那块毛毯软得很，我想躺上去睡一觉。 | That fur rug is so soft, I could nap on it.
毛毯刚才好像动了一下，是我眼花吧？ | Did the fur rug just move? My eyes, surely.`,
    f_rug_grand: `
这么大的花毯，旧世的大户人家才有吧。 | A rug that big? Only grand houses had those in the old world.
花纹我数到一半就饿了，先点菜。 | I got hungry halfway through counting the patterns. Ordering first.`,
    f_coffee: `
那台咖啡机冒的气有薄荷味，我鼻子通了三天。 | The steam from that coffee machine is minty. My nose has been clear for three days.
闻一下咖啡就醒了，喝下去就开始想人生了。 | One sniff of the coffee wakes me up. One sip and I'm rethinking my life.`,
    f_cactus: `
那棵仙人掌开花了没？没有？那我下次再来看。 | Has that cactus flowered yet? No? I'll come back and check.
我跟仙人掌保持距离，我们彼此尊重。 | The cactus and I keep our distance. Mutual respect.`,
    f_vending: `
贩卖机里最后一排的零食，看起来比我爷爷还老。 | The snacks in the back row of that vending machine look older than my grandfather.
我踢了贩卖机一脚，掉出来一张纸条：“下次用钱”。 | I kicked the vending machine. A note fell out: “Next time, use money.”`,
    f_arcade: `
街机上的第一名叫“AAA”，我找这个人很多年了。 | First place on that arcade machine is “AAA”. I've been looking for that person for years.
我在那台街机前面输掉了整个青春，还有七枚硬币。 | I lost my whole youth to that arcade machine. And seven coins.`,
    f_bookshelf: `
书架上那本书，最后一页被人撕了，害我编了十二个结局。 | One of the books on that shelf is missing its last page. I've made up twelve endings.
我在书里夹了一张纸条，下一个翻到的人会笑。 | I left a note in one of those books. Whoever finds it will smile.`,
    f_fan: `
坐在大风扇前面说话，声音会变机器人，啊——啊—— | Talk in front of that big fan and you sound like a robot. Aaa-aaa-aaa.
那台风扇一开，我就想起海边，还有我飞走的帽子。 | That fan always reminds me of the seaside. And of the hat I lost there.`,
    f_heater: `
暖炉旁边那个位子，冬天要用抢的。 | The seat next to that heater? In winter you have to fight for it.
我的袜子就是在那种暖炉上牺牲的。 | I lost a good pair of socks to a heater like that.`,
    f_robot: `
我跟那个机器人侍者聊了半天，后来才知道它是摆设。 | I talked to that robot waiter for ages. Then someone told me it's a statue.
那座机器人像刚刚是不是换了一只手拿盘子？ | Did that robot statue just switch the tray to its other hand?`,
    f_tireflower: `
轮胎里开花，说明路走到头了还能长出东西。 | Flowers growing in a tyre. So something can still grow where the road ends.
那个轮胎跑了十万里，现在负责闻花香，退休得真好。 | That tyre did a hundred thousand miles and now it sits there smelling flowers. That's how to retire.`,
    f_lampjar: `
罐子里的萤火虫是真的吗？它们排班吗？ | Are those real fireflies in the jar lamp? Do they work shifts?
萤火虫灯照着，汤里像有星星。 | By the light of the firefly lamp there are stars in my soup.`,
    f_bench: `
那条汽车座长椅，我一坐下就想系安全带。 | I sat on that car-seat bench and reached for the seat belt.
坐在车座上吃饭，总觉得正开往很好的地方。 | Eating on a car seat feels like being driven somewhere nice.`,
    f_counter: `
柜台上那道划痕，是有人数零钱数到天亮留下的。 | That scratch on the counter? Somebody stood there counting change till dawn.
我最喜欢柜台那一声“叮”，听起来像有好事发生。 | I love the ding from that counter. It sounds like good news.`,
    f_piano: `
那台钢琴有个键是用螺丝刀做的，声音反而最好听。 | One key on that piano is made from a screwdriver. It sounds the best of all.
没人弹的时候，钢琴自己会叹一口气，低音的。 | When nobody's playing, that piano sighs. In the low notes.`,
    f_dark_candles: `
黑蜡烛烧起来的烟是紫色的，看着有点上头。 | The smoke from those black candles is purple. Slightly dizzying.
听说黑蜡烛能把爱吃怪菜的人引过来。 | Word is those black candles draw in folks with strange tastes.`,
    f_specimen_jar: `
标本罐里那团东西，刚才是不是转过身了？ | Did that thing inside the specimen jar just turn around?
隔着玻璃看那只标本，总觉得它也在挑菜。 | Watching that specimen through the glass, it looks like it is choosing a dish too.`,
    f_incense_skull: `
骷髅头里飘出来的烟有点焦苦，但莫名让人饿。 | The smoke from that skull smells bitter and burnt, yet it makes me hungry.
那尊熏香骷髅摆在角落，整间店都带了点怪味。 | With that incense skull in the corner, the whole room has a strange air.`,
    f_abyss_altar: `
那个深渊祭坛一直在低声嗡鸣，像在召唤老饕。 | That abyss altar keeps humming softly, calling out to daring eaters.
盯着深渊祭坛看久了，普通菜反而显得太乖了。 | Stare at the abyss altar long enough and plain dishes start looking too tame.`,
    w_window: `
窗子开得真好，外面的末日看起来像一幅画。 | Lovely window. Through it the end of the world looks like a painting.`,
    w_porthole: `
那扇圆圆的船窗，让我一直觉得地板在晃。 | That porthole keeps making me feel the floor's rocking.`,
    w_buswindow: `
那是巴士的窗吧？我是不是在这扇窗上哈气画过笑脸？ | Isn't that a bus window? I think I once drew a smiley face on that very glass.`,
    w_lamp: `
铜壁灯的光黄黄的，照得每个人都像刚被原谅。 | The brass lamp gives such a warm light. Everybody looks freshly forgiven.`,
    w_lantern: `
琥珀挂灯里好像有只小虫，它睡了几万年，还赶上了晚饭。 | There's a tiny bug in that amber lantern. Slept for ages and still made it for dinner.`,
    w_sunset: `
墙上那幅断桥落日，我去过，画的人把蚊子省略了。 | I've been to that broken bridge in the picture. The painter left out the mosquitoes.`,
    w_portrait: `
墙上那幅机器人肖像，眼睛会跟着我走。它是不是也饿？ | The eyes in that robot portrait follow me around. Is it hungry too?`,
    w_neon: `
那碗霓虹面一闪一闪的，我看着它吃完了一整碗空气。 | That neon noodle bowl keeps flashing. I stared at it and ate a whole bowl of air.`,
    w_sign: `
墙上那副铁刀叉那么大，是给谁用的？ | Those iron knife and fork on the wall are huge. Who are they for?`,
    w_chef: `
海报上的厨师在对我笑，我决定相信他。 | The chef on that poster is smiling at me. I've decided to trust him.`,
    w_rift: `
那张裂隙海报，我盯久了，好像闻到另一边在煮饭。 | If I stare at that rift poster long enough I can smell someone cooking on the other side.`,
    w_clock: `
那个齿轮钟走得有点快，还是我吃得有点慢？ | Is that gear clock a bit fast, or am I eating a bit slowly?`,
    w_puffer: `
墙上那条河豚还鼓着腮帮子，它是不是还在憋气？ | That puffer on the wall still has its cheeks puffed out. Is it still holding its breath?
河豚说它没输，只是墙太硬了。我觉得有道理。 | The puffer says it didn't lose, the wall was just too hard. I find that convincing.`,
    w_warning_tape: `
墙上那条警戒带一贴，感觉进门就像在闯禁区。 | With that warning tape on the wall, walking in feels like crossing a hazard line.`,
    w_skull_trophy: `
墙上那副骷髅挂饰正盯着我，像在问我敢不敢点最怪的菜。 | That skull trophy on the wall is staring right at me, daring me to order the strangest dish.`,
    w_blackmarket_neon: `
那块紫红霓虹牌一亮，整条街都知道这里藏着狠菜。 | Once that purple neon sign lights up, the whole street knows something wild is cooking inside.`,
    o_postbox: `
门口那个邮筒，我投过一封信给十年后的自己，忘了留地址。 | I posted a letter to myself in ten years in that postbox. I forgot to put an address.`,
    o_clock: `
街钟说现在是吃饭时间。它每个钟点都这么说。 | The street clock says it's dinner time. It says that every hour.`,
    o_menu: `
门口的菜单牌我都会背了，要我背给你听吗？ | I know the board outside by heart. Shall I recite it?`,
    o_sign: `
外面那块霓虹立牌闪得我心慌，好像错过什么大事。 | That flashing sign outside makes me feel I'm missing something big.`,
    o_lantern: `
门口留了一盏灯，有灯的地方就算有人在等你。 | There's a lantern by the door. Where there's a lantern, somebody's waiting for you.`,
    o_planter: `
门口那桶苔藓是谁在浇水？它跟我点头了。 | Who waters that tub of moss outside? It nodded at me.`,
    o_arrow: `
那个箭头指着这里，我这辈子难得听一次指挥。 | That arrow points right here. For once in my life I did as I was told.`,
    o_holo: `
全息柱转啊转的，我跟着转了三圈，现在需要坐下。 | That holo pillar keeps spinning. I went round with it three times and now I need to sit.`,
    o_sludge_barrel: `
门口那桶紫泥一直冒着小泡，胆小的客人看了都要绕路。 | That purple sludge barrel outside keeps bubbling. Timid folks walk right past it.`,
    o_toxic_sign: `
门前立着剧毒警示牌，敢推门进来的都是狠人。 | With a toxic warning sign out front, anyone pushing the door open has nerve.`,
    o_purple_mist_sign: `
门口那块紫雾招牌把夜风都染成暗紫色了。 | That purple mist sign outside turns even the night breeze violet.`,
    // ---- In somebody else's diner, or anywhere: the staff ----
    staff_waiter: `
托盘要端平，心情也是。 | Keep the tray level. Keep your mood level.
我今天走了两万步，都没走出这间店。 | Twenty thousand steps today, and I never left the building.
客人笑一下，我的脚就不疼了。真的，你试试。 | When a customer smiles my feet stop hurting. Really. Try it.
我能同时记住六桌点的菜，就是记不住自己吃饭没有。 | I can remember six tables' orders at once. I can't remember if I've eaten.
刚才那个盘子差点掉了，没有人看见，对吧？ | I almost dropped a plate just now. Nobody saw that, right?
擦桌子有技巧：先哄它，再擦它。 | There's an art to wiping tables. First you sweet-talk them.
有位客人留了一颗纽扣当小费，我收下了，刚好缺一颗。 | A customer left me a button as a tip. I kept it. I was missing one.
老板，我不是在发呆，我是在待命。 | I'm not daydreaming, boss. I'm on standby.
围裙口袋里有三支笔，没有一支写得出来。 | Three pens in my apron. Not one of them works.
下班以后我想坐着，坐一整天，看别人走路。 | After work I'm going to sit down all day and watch other people walk.
我端菜从来不看脚，脚自己认得路。 | I never look at my feet when I'm serving. They know the way.
刚才那桌说谢谢说了四次，今天值了。 | That table said thank you four times. Made my day.
每张桌子都有名字，那张摇晃的叫小船。 | Every table has a name. The wobbly one's called Little Boat.
我跟碗说好了，今天谁都不许碎。 | I've had a word with the bowls. Nobody breaks today.
@dawn 椅子一张一张放下来，店就醒了。 | The chairs come down one by one, and the diner wakes up.
@day 中午这一阵最忙，老板，我走路都带风。 | Noon rush, boss. I'm making my own breeze.
@dusk 点灯的时候，我最喜欢看第一桌晚饭客人进门。 | When the lamps come on, I love watching the first dinner guests walk in.
@night 最后一桌吃完，我会把灯留到他走过街角。 | When the last table's done, I leave the light on till they turn the corner.
`,
    staff_chef: `
别碰那个锅，它正在想事情。 | Don't touch that pot. It's thinking.
火候这种东西，靠耳朵，不靠眼睛。 | You judge the heat with your ears, not your eyes.
盐是朋友，放太多就是损友。 | Salt is a friend. Too much of it is a bad influence.
我切洋葱从来不哭，是洋葱在哭。 | I never cry when I cut onions. The onions do.
偷吃不叫偷吃，叫品质管理。 | It isn't snacking. It's quality control.
每口锅都有脾气，这口最讨厌别人说“随便”。 | Every pan has its moods. This one hates it when people say “anything's fine”.
老板，我手上的烫伤连起来，是一张地图。 | Boss, if you join up my burns, they make a map.
有人问我秘方是什么。我说是洗手。 | People ask for my secret. I tell them it's washing my hands.
刀要快，话要慢，汤要刚刚好。 | Sharp knife, slow words, soup just right.
我昨晚梦见一道新菜，醒来只记得它很圆。 | I dreamed up a new dish last night. All I remember is that it was round.
客人把盘子舔干净，比给我发奖状还好。 | A plate licked clean beats any certificate.
这把锅铲跟了我九年，比我的感情都长。 | I've had this spatula nine years. Longer than any relationship.
火太大了不要骂它，它只是太热情。 | When the fire's too high, don't scold it. It's just enthusiastic.
听到“再来一份”，我可以再站八个小时。 | When I hear “one more, please”, I can stand another eight hours.
@dawn 炉子要先暖一暖，跟人一样，刚起床脾气大。 | The stove needs warming up. Like people, it's grumpy first thing.
@day 中午火不能停，锅铲比我的心跳还快。 | The fire can't stop at noon. My spatula's faster than my heartbeat.
@dusk 晚饭的汤从下午就开始炖了，现在刚好。 | The dinner soup has been going since the afternoon. It's just right now.
@night 关火之前，我会再尝一口，确定它今天过得不错。 | Before I turn the heat off I taste it once more, to make sure it had a good day.
`,
    staff_boss: `
（今天也没有把店烧掉，很好。） | (Didn't burn the place down today either. Good.)
（柜台擦了又擦，其实是在想事情。） | (I've wiped the counter twice. Really I'm just thinking.)
（每个空碗，都是一句说不出口的谢谢。） | (Every empty bowl is a thank-you nobody said out loud.)
（有时候想关门去旅行，走到门口，闻到汤，又回来了。） | (Sometimes I want to close up and travel. I get to the door, smell the soup, and turn back.)
（世界都这样了，还有人记得推椅子。真好。） | (After everything that's happened, people still push their chairs back in. That's something.)
（肚子好饿。开餐厅的人为什么总是最后吃？） | (I'm starving. Why does the owner always eat last?)
（要是有人问起，就说那个焦味是特色。） | (If anyone asks, the burnt smell is our signature.)
（钥匙，围裙，零钱，微笑。好，都带了。） | (Keys, apron, change, smile. Good, I've got everything.)
（等哪天不忙了，我要坐在自己店里，点一份菜。） | (One quiet day I'm going to sit down in my own diner and order something.)
（这里从前只有一口锅，一块布，还有一个不服气的我。） | (All there was at the start: one pot, one tarp, and me, too stubborn to quit.)
@dawn （开门前这十分钟，是一天里唯一安静的时候。） | (These ten minutes before opening are the only quiet ones all day.)
@night （打烊了。数完钱，数星星。） | (Closed. Counted the money. Now the stars.)
`,
    // How the staff are doing, worst first in talk.js: pay missed, about to leave, no strength left, low mood, tired, both shifts, well.
    owed_waiter: `
老板，上次的日薪我没领到。我不急，我的房东急。 | Boss, I never got my pay last time. I'm not worried. My landlord is.
我今天笑得比较省，等领到日薪再笑全套的。 | I'm saving on smiles today. You get the full set on payday.
再有一次领不到日薪，我可能真的要去别家端盘子了。 | One more payday like that and I may really go and carry plates somewhere else.
下次发日薪的时候，要留够金币哦。我先提醒，这样大家都不尴尬。 | Please keep enough gold for the next payday. I'm saying it now so nobody has to feel awkward.
`,
    owed_chef: `
老板，上次发日薪，你的金币不够。我的刀记得，我也记得。 | Boss, you were short of gold last payday. My knife remembers. So do I.
菜可以少放盐，日薪不能少发。 | You can go easy on the salt. You can't go easy on the wages.
没领到日薪的那天，我把洋葱切得特别碎。 | The day I didn't get paid, I chopped the onions very, very fine.
下次发日薪以前，先别买新家具，好吗？ | Maybe no new furniture before the next payday?
`,
    leaving_waiter: `
老板，有家店问我要不要过去。我还没回答。 | Boss, another place asked if I'd come over. I haven't answered yet.
我把围裙洗干净叠好了。……没什么，只是先叠好。 | I've washed my apron and folded it. ... It's nothing. I just folded it.
我以前想在这里做到老，现在只想做到下班。 | I used to want to grow old here. Now I just want to get to the end of the shift.
准时发日薪，累的时候让我歇一歇。我要的就这两样。 | Pay me on time, and let me rest when I'm worn out. That's all I'm asking.
`,
    leaving_chef: `
我的刀已经包好了一半。另一半，看你。 | Half my knives are packed. The other half is up to you.
老板，我昨晚写辞职信，写到“谢谢”两个字，就写不下去了。 | Boss, I started a resignation letter last night. I got as far as “thank you” and couldn't go on.
我不想走。准时发日薪，让我睡够，就这两件事。 | I don't want to leave. Pay me on time and let me sleep. Just those two things.
这口锅怎么用，我写在墙上了。万一哪天我不在。 | I've written on the wall how to handle this pan. In case I'm not here one day.
`,
    spent_waiter: `
老板，我的腿先下班了，剩我一个人在这里。 | Boss, my legs have clocked off. It's just me here now.
我刚才对着一张空椅子说了“欢迎光临”。 | I just said “welcome” to an empty chair.
老板，我一点力气都没有了。让我坐一下，一下就好。 | Boss, I've got nothing left. Let me sit down. Just for a moment.
再不让我休息，我的心情会先垮，然后就是我。 | If I don't get a rest, my mood goes first. Then I go.
`,
    spent_chef: `
我刚才拿着盐罐找盐，找了五分钟。 | I just spent five minutes looking for the salt. I was holding it.
锅铲越来越重。是它长大了，还是我没力气了？ | The spatula keeps getting heavier. Is it growing, or am I running out?
让我睡一觉，我就好了。现在盐和糖在我眼里长得一样。 | One good sleep and I'll be fine. Right now salt and sugar look the same to me.
我说过闭着眼睛也能炒菜，可是现在是真的睁不开。 | I always said I could cook with my eyes closed. Now I can't get them open.
`,
    low_waiter: `
今天的“欢迎光临”，我说得有点小声，对不起。 | My “welcome” is a bit quiet today. Sorry.
我没有生气，我只是脸累了。 | I'm not angry. My face is just tired.
客人吃得开心，我会好一点。不是客套话，真的会。 | When the guests go home happy I feel better. I'm not being polite. I really do.
让我好好歇一次，回来你又会看到爱笑的我。 | Give me one proper rest, and you'll get the smiling one back.
`,
    low_chef: `
今天还没切洋葱，我就想哭了。 | I haven't even cut the onions today and I already feel like crying.
别问我怎么了，拿一个吃干净的盘子给我看看，我就好了。 | Don't ask what's wrong. Show me a plate somebody finished. That'll do it.
连锅都觉得我今天话少。 | Even the pan thinks I'm quiet today.
我需要睡一觉，再听一句“好吃”。顺序不能反。 | I need a sleep, and then somebody saying “delicious”. In that order.
`,
    tired_waiter: `
我开始羡慕客人了，他们有椅子。 | I'm starting to envy the guests. They get chairs.
从厨房到门口，怎么比刚上班的时候远了一倍？ | How did the walk from the kitchen to the door get twice as long since my shift began?
老板，我快没力气了，能不能排我休息一下？ | Boss, I'm nearly out of strength. Could you put me down for a break?
我刚才靠着墙，才靠了三秒，梦都做完一个了。 | I leaned on the wall for three seconds and got through a whole dream.
`,
    tired_chef: `
我的手还在炒菜，我的人已经躺下了。 | My hands are still cooking. The rest of me is already lying down.
老板，我力气剩不多了，先想想谁来跟我换班。 | Boss, I haven't got much left in me. Start thinking about who takes over.
我现在最喜欢炖菜，因为可以站着打个盹。 | Stew is my favourite right now. I can nap on my feet.
我打了一个哈欠，差点把汤的香味全吸走。 | I yawned just now and almost breathed in all the smell of the soup.
`,
    double_waiter: `
早班是我，晚班也是我。交班的时候，我对自己说辛苦了。 | The morning shift is me. The evening shift is me too. At changeover I thank myself for the hard work.
两个班都有我，有客人以为我是双胞胎。 | I'm on both shifts. One guest thinks I'm twins.
多请一个人跟我轮班吧，我快忘记休息是什么样子了。 | Hire somebody to take turns with me. I'm forgetting what a break looks like.
`,
    double_chef: `
早班晚班都是我，这口锅见我比见锅盖还多。 | Morning and evening, it's all me. This pan sees more of me than of its lid.
两个班连着站，站久了会倒的。老板，再找一个厨师跟我换手吧。 | Nobody can stand through both shifts for ever. Get a second chef to swap with me, boss.
我上次下班是什么时候？我问锅，锅也不记得。 | When did I last go home? I asked the pan. The pan doesn't remember either.
`,
    fresh_waiter: `
今天腿很轻，心情也好，再来十桌都行。 | My legs feel light and I'm in a good mood. Bring me ten more tables.
有睡饱，有饭吃，有地方笑。这份工作我想做很久。 | Enough sleep, enough food, and a place to smile. I'd like to keep this job a long time.
老板，我现在状态很好，你快去门口多叫几个客人进来。 | I'm on top form, boss. Go and call a few more guests in.
`,
    fresh_chef: `
今天精神好，切菜都切出节奏来了。你听。 | I'm wide awake today. Even my chopping has a beat. Listen.
休息够了再拿刀，葱花每一片都一样大。 | When I'm well rested, every slice of spring onion comes out the same.
今天有没有人要点最难的菜？我想露一手。 | Is anyone ordering something difficult today? I feel like showing off.
`,
    // Guests who know this diner: how often they came, how the last visit went, and each person's own words (known_ + picture).
    first: `
我是第一次来，先跟这张椅子打个招呼。 | It's my first time here. Let me say hello to the chair.
第一次来的店，我会先看看别人吃得开不开心。 | In a new place I always check first whether the others look happy.
我没来过这里，是被香味骗进来的。 | I've never been here before. The smell tricked me into it.
好吃的话，我不告诉别人。很好吃的话，我就忍不住了。 | If it's good, I'll keep it to myself. If it's very good, I won't manage to.
我是新客人，请对我好一点，我很容易变成老客人。 | I'm new here. Be nice to me. I turn into a regular very easily.
`,
    back: `
我不是碰巧路过，我是专门来的。 | I didn't just happen to be passing. I came here on purpose.
上次回去，我跟朋友讲你们的菜，讲到自己又饿了。 | Last time I went home and told a friend about your food, until I was hungry again.
我记得来这里的路。我平时连回家的路都要想一下。 | I remembered the way here. Usually I have to think about the way home.
老板，你还记得我吗？没关系，我记得这里的味道。 | Remember me, boss? It's all right. I remember how this place smells.
第一次来是因为饿，再来就是因为想来。 | The first time I came because I was hungry. This time I came because I wanted to.
`,
    often: `
我在这里吃过 {days} 天的饭了，比我写日记的天数还多。 | I've eaten here on {days} days. I haven't kept a diary that long.
{waiter}看到我来，就先去跟厨房说：那位来了，多煮一点。 | When {waiter} sees me coming, the kitchen gets told: that one's here, make extra.
老板，我现在点菜都不看菜单，看了反而会犹豫。 | I don't look at the menu any more, boss. It only makes me hesitate.
我家的锅很久没开火了，它可能以为我搬走了。 | I haven't used my own pot in ages. It probably thinks I've moved out.
我跟别人见面，都约在你们门口。见完就顺便吃。 | I arrange to meet everyone at your door. Then, since we're here, we eat.
`,
    old: `
{days} 天了，老板。别家的饭，我现在吃一口就开始想你们。 | {days} days, boss. One bite of anybody else's food and I start to miss yours.
我是老客人了。要是哪天我没来，你要派人找我。 | I'm an old regular. If I don't turn up one day, send somebody to look for me.
新客人问我哪道菜好吃，我讲得太久，他自己都吃完了。 | A new guest asked me what's good here. I went on so long that they'd finished eating.
看着这家店走到今天，我有点骄傲，虽然我只负责吃。 | I've watched this place come this far, and I'm a little proud. All I ever did was eat.
老板，不用招呼我，我是自己人。……不过饭不能少。 | No need to look after me, boss. I'm family. ... Just don't make my portion smaller.
`,
    last_good: `
上次上菜快，味道也好，我当然要再来。 | Last time the food was quick and it was good. Of course I came back.
上次的「{last}」，我到现在还在想。 | I'm still thinking about that “{last}” from last time.
上次那一顿样样都好，我回去的路上一直在哼歌。 | Everything was right last time. I hummed all the way home.
`,
    last_food: `
上次等「{last}」等了好久，桌子的纹路我都背下来了。今天能快一点吗？ | I waited so long for the “{last}” last time that I know every scratch on the table. Could it be quicker today?
老板，上次上菜好慢。是少一个炉灶，还是少一个人？ | The food took ages last time, boss. Are you short of a stove, or short of a pair of hands?
我这次带了饼干，免得又像上次等那么久。 | I brought biscuits this time, in case it takes as long as last time.
`,
    last_seat: `
上次等位子等了太久，我站着，把坐下的感觉回忆了一遍。 | I waited so long for a seat last time that I tried to remember what sitting feels like.
老板，再摆一张桌子吧，上次我等到脚都麻了。 | Put in one more table, boss. Last time I waited till my feet went numb.
上次等位等太久，所以今天我是跑着来的。 | Last time I waited too long for a table, so today I ran here.
`,
    last_bill: `
上次吃完以后，我在柜台前等了好久。老板，别忘了收钱呀。 | Last time I stood at the counter for ages after my meal. Boss, don't forget to take the money.
上次等着结账，等到我又饿了。 | Last time I waited so long to pay that I got hungry again.
这次我先把金币数好了。上次结账真的太慢。 | I've counted out my gold already. Paying took far too long last time.
`,
    last_taste: `
上次的「{last}」……我们都忘了它吧，今天重新来过。 | About that “{last}” last time... let's both forget it and start again today.
上次的味道有点难懂。厨师多练练，我也多试试。 | Last time the taste was hard to understand. Let the chef practise some more, and I'll keep trying too.
上次那道菜不太行，可是我想再相信你们一次。 | That dish last time wasn't very good. I'd like to believe in you once more, though.
`,
    last_wish: `
上次想吃的菜没有，今天我带着同一个愿望又来了。 | You didn't have what I wanted last time. I've come back with the same wish.
老板，仓库补货了吗？上次我想吃的，你们都做不出来。 | Have you restocked, boss? Last time you couldn't make a thing I wanted.
菜单上多几种菜吧，上次我看来看去，没有一道是我想吃的。 | Put a few more kinds of dishes on the menu. Last time I looked and looked, and nothing was for me.
`,
    last_ill: `
上次吃完「{last}」，我肚子疼了一晚上。今天请温柔一点。 | After that “{last}” last time my stomach hurt all night. Please be gentle today.
上次吃坏了肚子，我还是来了。这叫勇敢，还是叫傻？ | Last time the food made me ill, and here I am again. Is that brave or silly?
老板，骷髅头多的菜，别再端给我了，拜托。 | Boss, no more dishes with all those skulls on them. Not for me. Please.
`,
    last_ill_3: `
上次吃完以后，我重新启动了四次。今天请温柔一点。 | After last time's meal I had to restart four times. Please be gentle today.
系统提示：上次的食物不兼容。我还是来了。原因：不明。 | System notice: last time's food was not compatible. I came anyway. Reason: unknown.
`,
    // Pictures 1, 2, 3, 4 and 14 eat here: their days are days with a meal. The others only pass by: days on which the player talked to them.
    known_1: `
我在这里吃过 {days} 天了，每来一天，我就在帽子里面划一道。 | I've eaten here on {days} days. I scratch a line inside my helmet for each one.
以前只有矿上的人会等我上来。现在你也会看着门口，我看见了。 | It used to be only the mine that waited for me to come up. Now you watch the door too. I've noticed.
老伴问我天天往哪里挖，我说，往饭碗里挖。 | The wife asks where I'm digging these days. In a rice bowl, I tell her.
`,
    known_2: `
世界上只有一个地方我不会迷路，就是这里。别的地方，我连出口都找不到。 | There's only one place I never get lost on the way to, and it's here. Everywhere else I can't even find the way out.
以前背包里要放三天的干粮，认识你以后，我只带一双筷子。 | I used to pack three days of rations. Since I met you I just carry chopsticks.
我跟我的猫提起过你，它想知道你们有没有鱼。 | I told my cat about you. She wants to know if you have fish.
`,
    known_3: `
已为这家店新建一个文件夹，名称：“喜欢”。目前有 {days} 个文件。 | I have made a folder for this diner. Name: “Things I like”. It holds {days} files.
您的脸已经保存。如果丢失，我会难过。难过功能正在安装。 | Your face has been saved. If I lose it, I will be sad. Sadness is still installing.
因为常来这里，我的幽默进度已上升到百分之四。哈哈。 | Thanks to my visits here, my humour has risen to four percent. Ha ha.
`,
    known_4: `
影子说它认得你。它很少认得人。 | My shadow says it knows you. It hardly ever knows anybody.
我把勺子胸针别在左边，因为左边靠近你们这家店。 | I wear my spoon brooch on the left. That's the side nearest your diner.
你们家锅底的味道，我闭着眼睛都认得出来。那是一首诗。 | I'd know the smell of your burnt pans with my eyes shut. It's a poem.
`,
    known_5: `
你跟我打过 {days} 天的招呼了。走路的人，最记得这种事。 | You've said hello to me on {days} days now. People who walk a lot remember that sort of thing.
年纪大了，脚会自己挑路。我的脚老是挑你门口这一条。 | At my age your feet choose the road themselves. Mine keep choosing the one past your door.
我走回头路，多半是回去找眼镜。今天不是，今天是来看看你。 | When I turn back it's mostly for my glasses. Not today. Today I came to see how you are.
`,
    known_6: `
别人问我最厉害的朋友是谁，我说是开餐厅的那个。就是你啦。 | They asked who my coolest friend is. I said the one with the diner. That's you.
我给你留了一只虫……口袋破了，它走了。对不起。 | I saved a bug for you... but my pocket has a hole, and it left. Sorry.
你跟我讲过 {days} 天的话了！我会数，我数了两次。 | You've talked to me on {days} days! I can count. I counted twice.
`,
    known_7: `
你们门口有一颗螺丝松了，我路过就看见了。下次我带扳手来。 | There's a loose screw by your door. I spotted it walking past. I'll bring a wrench next time.
我跟我妹说我认识你，她第一次相信我讲的话。 | I told my sister I know you. First time she's ever believed me.
熟人跟开惯的机器一样，听到声音就安心。 | A friend is like a machine you know well. You hear the sound and you relax.
`,
    known_8: `
天黑的时候，我先找你们店的灯，再找跑道。 | When it gets dark I look for your lights first, and the runway second.
飞行日志上写着：跟开餐厅的朋友说过话，{days} 天。这一页我折了角。 | It's in my logbook: talked to my friend with the diner, {days} days. I've folded the corner of that page.
油表问我怎么又往这边飞，我说是顺风。其实今天一点风都没有。 | The fuel gauge asked why I'm flying this way again. Tailwind, I said. There isn't any wind today.
`,
    known_9: `
我给这家店织了一个方块，就在披风左边，闻起来有点油。 | I've woven a square for this diner. It's on the left of my poncho. It smells a little of cooking oil.
羊问我最近老是往哪里跑，我说去看一个开餐厅的朋友。 | The sheep asked where I keep going these days. To see a friend with a diner, I said.
我妈问我在外面有没有人照应。我说有，有个开餐厅的，见到我就打招呼。 | My mother asked if anyone out here looks after me. I said yes, someone with a diner who always says hello.
`,
    known_10: `
朋友！认识你 {days} 天，我一次都没跟你推销。你知道这对我有多难吗？ | My friend! {days} days I've known you, and I haven't tried to sell you a thing. Do you know how hard that is for me?
我跟客人说我的货好，跟自己说你的人好。第二句是真的。 | I tell customers my goods are good. I tell myself you're good. The second one is true.
老朋友之间不谈生意。……你那口锅卖不卖？ | Old friends don't talk business. ... Is that pan of yours for sale?
`,
    known_11: `
最常经过的地址，第一名：你们门口。第二名：充电站。 | Address passed most often: your door. Second place: the charging station.
我绕路经过这里，系统问我原因，我填了“想念”。 | I took a detour past here. The system asked for a reason. I entered “missed you”.
那只追我的狗也学会来这里的路了。对不起。 | The dog that chases me has learned the way here too. Sorry.
`,
    known_12: `
我画了你们的店，你站在中间，头特别大，因为你很重要。 | I drew your diner. You're in the middle with a really big head, because you're important.
老师问我长大要当什么，我说当你们的邻居。 | Teacher asked what I want to be when I grow up. I said your neighbour.
我又有一颗牙在摇了。这颗送给你，不卖。 | I've got another wobbly tooth. This one's for you. Not for sale.
`,
    known_13: `
我才没有喜欢跟你聊天。我只是聊了 {days} 天而已。 | I don't like talking to you, all right? I've done it on {days} days, that's all.
谁敢说你家难吃，我就瞪他。我对着镜子练过了。 | If anyone calls your food bad, I'll glare at them. I've practised in the mirror.
我写了一首歌骂全世界，你们店我没有写进去。 | I wrote a song insulting the whole world. I left your diner out.
`,
    known_14: `
孩子，几天没见，你又瘦了。……昨天才见过？那也是瘦了。 | Child, I haven't seen you for days and you've got thinner. ... We met yesterday? Thinner all the same.
你走路的声音我认得，比我孙子的还熟。 | I know the sound of your footsteps. Better than my own grandson's.
我想给你也织一朵花。告诉奶奶，你喜欢什么颜色？ | I'd like to knit a flower for you too. Tell Granny, what colour do you like?
`,
    known_15: `
等我哪天真的上了天，往下看，第一个要找的就是你们的屋顶。 | When I really do get up there, the first thing I'll look for down here is your roof.
任务日志：跟开餐厅的人通话 {days} 天。对方友善，有厨房。不想返航。 | Mission log: contact with the diner owner on {days} days. Friendly. Has a kitchen. No wish to return.
不是我爱来，是重力把我拉过来的。要怪就怪重力。 | I don't come here because I want to. Gravity pulls me. Blame gravity.
`,
    known_16: `
小绿看到你会转过来。它平时只转向太阳。 | Sprig turns towards you when you're near. It usually only does that for the sun.
我在你们街角埋了一颗种子，等它长出来，你就知道是哪里了。 | I planted a seed on your corner. You'll know where when it comes up.
老朋友就像老根，看不见，可是拔不走。 | Old friends are like old roots. You don't see them, but you can't pull them out.
`,
    known_17: `
地图更新：这家店已从“餐厅”改为“会回来的地方”。 | Map update: this diner has been changed from “restaurant” to “place I come back to”.
记录：我们说过话的日子，{days} 天。别的地方都没有这个数字。 | On record: days we have talked, {days}. No other place has a number like that.
有人问路，我都从这里开始讲。从这里开始，我不会讲错。 | When people ask me the way, I always start from here. Starting from here, I never get it wrong.
`,
    me: `
（出来吃别人做的饭，原来是这种感觉。） | (So this is what it's like when someone else cooks.)
（偷偷学一下他们的摆盘。） | (Let me just take a quiet look at how they plate things.)
（嗯，这家的椅子比我家的好坐……不行，不能认输。） | (Hm, these chairs are comfier than mine... No. I won't admit it.)
（今天我是客人，不许去帮忙收盘子。） | (I'm a guest today. I will not get up and clear the plates.)
`,
    trader: `
看看不要钱，不看才可惜！ | Looking is free. Not looking is a pity!
我的货都有故事，故事另外收费。开玩笑的。 | Everything I carry has a story. The story costs extra. I'm joking.
走遍废土，就这里的门槛让我愿意弯腰脱鞋。 | I've been all over the wasteland. This is the one doorstep I'd take my shoes off for.
快一点，朋友，我的骆驼停在不能停的地方。 | Quickly, my friend. My camel's in a no-parking zone.
`
  };

  // ---- Anything at all: anyone may say these ----
  const ANY = `
我觉得鸽子是上班的，你看它们那个走路的样子。 | I think pigeons have office jobs. Look at how they walk.
如果明天是末日，那昨天那场是什么，彩排吗？ | If the world ends tomorrow, what was the last one? A rehearsal?
我把闹钟修好了，现在它准时地吵我。 | I fixed my alarm clock. Now it annoys me on time.
你有没有觉得，袜子永远只丢一只，是因为另一只要留下来作证？ | Ever wonder why you only lose one sock? The other one stays behind as a witness.
我有个朋友跟自动门吵架，门赢了。 | A friend of mine had an argument with an automatic door. The door won.
昨天学会了一个道理，今天忘了，不过心情还在。 | I learned something important yesterday. I've forgotten it, but the feeling's still there.
听说猫有九条命，它们用在第几条的时候开始看不起人？ | Cats have nine lives. Which one is it when they start looking down on us?
我在练习不叹气，已经坚持了……唉。 | I'm practising not sighing. I've gone a whole... sigh.
有人把“欢迎光临”的垫子放在悬崖边上，太没礼貌了。 | Somebody put a welcome mat at the edge of a cliff. Very bad manners.
我的影子今天比我瘦，我有点不高兴。 | My shadow's thinner than me today. I'm not happy about it.
你说鱼知不知道自己是湿的？ | Do you think fish know they're wet?
我决定从今天起做一个有秘密的人。啊，说出来了。 | From today I'm going to be a person with a secret. Oh. I just told you.
昨晚停电，我跟我自己聊得很愉快。 | The power went out last night. Had a lovely chat with myself.
有一种花只在没人的地方开，那是谁发现的？ | There's a flower that only blooms when nobody's there. So who found out?
我想把今天折起来，放进口袋，明天再打开。 | I'd like to fold today up, put it in my pocket and open it again tomorrow.
别人捡到钱，我捡到一只手套，然后花了一个月找另一只。 | Some people find money. I found a glove, and spent a month looking for the other one.
打嗝打了三天，后来有人还我钱，吓好了。 | I had hiccups for three days. Then someone paid me back what they owed. Cured by shock.
那边墙上有人写“别回头”，害我每次都回头。 | Someone wrote “Don't look back” on that wall. Now I look back every time.
我睡午觉的时候错过了一个机会，不过那个午觉很好。 | I slept through a big opportunity. It was a very good nap, though.
废土上最稀有的东西？一双成对的筷子。 | The rarest thing in the wasteland? A matching pair of chopsticks.
有个人每天在街口跟大家说早安，后来他不在了，大家就轮流说。 | A man used to say good morning to everyone at that corner. When he was gone, we started taking turns.
如果石头会说话，应该都在说“别踩了”。 | If stones could talk, they'd mostly say “ow”.
我一直以为自己很幽默，后来才知道大家是在咳嗽。 | I always thought I was funny. Turns out people were coughing.
今天捡到一把钥匙，现在只差一扇门。 | I found a key today. Now I just need a door.
你看那朵云像不像一只鞋？那朵像另一只。天空掉了一双鞋。 | Doesn't that cloud look like a shoe? And that one's the other shoe. The sky's lost its shoes.
我爷爷的爷爷见过电梯，他说那是会动的房间，没有人信。 | My great-great-grandfather saw a lift once. A room that moves, he said. Nobody believed him.
有时候我站在路中间，忘了自己是来还是去。 | Sometimes I stop in the road and forget whether I'm coming or going.
老鼠也有家庭，我昨天看到一只在教小的过马路。 | Rats have families too. I saw one yesterday teaching the little ones to cross the road.
我不迷信，不过左脚先出门那天，总会踩到东西。 | I'm not superstitious. But whenever I step out left foot first, I step in something.
据说从前的人，手里拿着一块发光的板子，就不会迷路，但也不看路。 | They say people once carried glowing slabs so they'd never get lost. They also never looked where they were going.
上个礼拜我把愿望写在纸船上放走，昨天它又漂回来了，说地址不详。 | I put a wish on a paper boat last week. It floated back yesterday. No such address.
有人能分清沙子的颜色，也有人能分清“没事”有几种意思。 | Some people can tell ten colours of sand. Others can tell ten kinds of “I'm fine”.
如果我说我昨天看见一头鲸鱼从天上飞过去，你会请我吃饭吗？ | If I told you I saw a whale fly over yesterday, would you buy me dinner?
我把烦恼写在石头上丢远远的，结果有人捡到了，说他也是。 | I wrote my worry on a stone and threw it far away. Someone found it and wrote “me too”.
刚刚有人对我说“好久不见”，我不认识他，可是我也觉得好久不见。 | Someone just told me “long time no see”. I don't know them. But it did feel like a long time.
旧世界留下最多的东西是椅子，可见他们很累。 | What the old world left behind most is chairs. They must have been tired.
废土上没有交通灯，但大家还是会在那个路口停一下，习惯吧。 | There are no traffic lights anymore, but everybody still stops at that crossing. Habit, I suppose.
你有没有试过对着井喊自己的名字？我那口井会回我“谁啊”。 | Ever shouted your name down a well? Mine answers “Who?”
我家的门已经没了，但我还是会敲一敲再进去。 | My house has lost its door. I still knock before I go in.
有一间学校只剩黑板，上面写着“明天小考”，写了四十年。 | There's a school with nothing left but a blackboard. “Quiz tomorrow,” it says. It's said that for forty years.
昨天一只乌鸦偷了我的扣子，今天它还了一颗更亮的，我们算是朋友了吗？ | A crow stole my button yesterday. Today it brought me a shinier one. Are we friends now?
我最近在学着什么都不做，比想象中难，手会痒。 | I'm learning how to do nothing. It's harder than it sounds. My hands get bored.
那个坐在水塔上的人，我以为他在瞭望，原来他在躲他老婆。 | The man up on that water tower? I thought he was the lookout. He's hiding from his wife.
有两个人为了一棵树的影子吵架，吵到影子走了。 | Two people were arguing over who gets the shade of a tree. They argued until the shade left.
我的梦最近都是黑白的，可能是在省电。 | My dreams have been in black and white lately. Maybe they're saving power.
有一次我捡到一本相册，里面的人都不认识，我还是把它放在了床头。 | I once found a photo album full of strangers. I keep it by my bed all the same.
指甲剪是人类最伟大的发明，你去没有的地方住三个月就知道。 | Nail clippers are humanity's greatest invention. Try three months without them.
昨天的我一定很恨今天的我，把碗都留给我洗。 | Yesterday's me must hate today's me. Left all the washing-up.
有风的时候，那座断桥会唱歌，唱得比我好。 | When it's windy the broken bridge sings. Better than I do.
雨停了以后，水坑里有两个天空，我都选不出来看哪个。 | After the rain there are two skies, one of them in the puddle. I can never decide which to look at.
我每天跟同一根电线杆打招呼，有一天忘了，晚上睡不着。 | I say hello to the same lamp post every day. I forgot once and couldn't sleep.
你闻，要变天了。也可能是我的靴子。 | Smell that? The weather's about to turn. Or it's my boots.
有人在沙漠里开了一间伞店，大家笑他，后来大家都去那里躲太阳。 | A man opened an umbrella shop in the desert. We all laughed. Now we all go there for the shade.
假如时间可以存起来，我想把刚才那三分钟存起来。 | If you could save up time, I'd put away the last three minutes.
昨天有个陌生人帮我拍掉了肩膀上的灰，什么也没说。我记了一整天。 | A stranger brushed the dust off my shoulder yesterday and didn't say a word. I thought about it all day.
我有一把椅子专门放衣服，它已经很久没见过人了。 | I have a chair that's only for clothes. It hasn't seen a person in years.
那座铁塔顶上有个鸟巢，里面全是勺子。 | There's a nest on top of that pylon. It's full of spoons.
我学狼叫，来了三只狗和一个推销员。 | I howled like a wolf. Three dogs and a salesman showed up.
如果倒着走，时间会不会也害羞一下？ | If I walk backwards, does time feel a bit embarrassed?
今天全世界都对我很好，我开始觉得可疑了。 | The whole world's been nice to me today. I'm getting suspicious.
我们村的钟只敲十一下，因为敲钟的人觉得十二点太晚了。 | The bell in our village only strikes eleven. The bell-ringer thinks twelve is too late.
雕像的鼻子都不见了，我怀疑有人在收集。 | All the statues have lost their noses. I think someone's collecting them.
有个小偷偷了我的日记，第二天还回来，还帮我改了错字。 | A thief stole my diary. Brought it back the next day with the spelling corrected.
我今天走路没有踩到任何一条裂缝，应该会有奖品吧。 | I haven't stepped on a single crack all day. There must be a prize.
对面那栋楼每晚三楼会亮灯，可是那栋楼没有三楼。 | Every night a light comes on on the third floor over there. That building has no third floor.
据说把耳朵贴在铁轨上，可以听见很久以前的火车。 | They say if you put your ear to the rails, you can hear trains from long ago.
我认识一个人，专门帮别人保管秘密，后来他胖了很多。 | I know a man who keeps other people's secrets. He's put on a lot of weight.
下次如果有人问你“在吗”，你就说“看情况”。 | Next time someone asks “are you there?”, tell them “it depends”.
我不是在发呆，我是在让脑子放风。 | I'm not spacing out. I'm letting my brain out for some air.
废土上的日子，一天有二十四个小时，其中三个小时在抖鞋子里的沙。 | A wasteland day has twenty-four hours. Three of them you spend shaking sand out of your shoes.
@day 刚才跟一只蜥蜴对视，它晒太阳的样子，比我成功。 | I just locked eyes with a lizard. It sunbathes better than I do anything.
如果有一天我成名了，请记得我现在的样子，头发比较多。 | If I'm ever famous, remember me like this. With hair.
`;

  // ---- Lines put together from the lists below: they hardly ever come out the same twice ----
  const MADE = `
听说{who}在{place}{did}，你信吗？ | They say {who} {did} {place}. Do you believe that?
昨天{who}在{place}{did}，我亲眼看见的，差不多亲眼。 | Yesterday {who} {did} {place}. I saw it with my own eyes, more or less.
大新闻：{who}{did}，地点是{place}。 | Big news: {who} {did} {place}.
我跟你说，{who}在{place}{did}的时候，千万不要笑。我笑了。 | Let me tell you: when {who} {did} {place}, I should not have laughed. I laughed.
为什么没有人谈论{who}在{place}{did}的事？ | Why is nobody talking about how {who} {did} {place}?
我昨晚梦见{who}在{place}{did}，醒来枕头上都是沙。 | I dreamed {who} {did} {place}. When I woke up there was sand on my pillow.
那年冬天，{who}在{place}{did}，后来大家都学会了。 | That winter {who} {did} {place}. Before long everyone was doing it.
我赌两枚金币，这是真的：{who}在{place}{did}。 | I'd bet two gold it's true: {who} {did} {place}.
传单上写着：{who}在{place}{did}，欢迎参观。 | There was a leaflet: “{who} {did} {place}. Visitors welcome.”
我外婆说，她年轻的时候{who}也在{place}{did}。 | Granny says that when she was young, {who} {did} {place} too.
我丢了{thing}，如果看到，请替我跟它说声抱歉。 | I've lost {thing}. If you see it, tell it I'm sorry.
我用{thing}换了{thing2}，现在有点后悔，又有点得意。 | I traded {thing} for {thing2}. I'm half sorry and half proud.
口袋里只剩{thing}和{thing2}，今天也算富有。 | All I've got in my pockets is {thing} and {thing2}. I call that rich.
在{place}捡到{thing}，旁边还放着{thing2}，这一定是个暗号。 | I found {thing} {place}, right next to {thing2}. It has to be a signal.
有人在{place}留下{thing}，附了一张纸条：“给需要的人”。 | Somebody left {thing} {place}, with a note: “For whoever needs it.”
如果只能带三样东西去{place2}：{thing}、{thing2}，还有晚饭。 | If I could take only three things to {place2}: {thing}, {thing2}, and dinner.
有个商人说{thing}可以带来好运，我买了两份，运气还在路上。 | A merchant told me {thing} brings luck. I bought two. The luck's still on its way.
我把{thing}埋在{place}，画了地图，然后把地图也埋了。 | I buried {thing} {place}. I drew a map. Then I buried the map.
{food}放到第三天，会开始像{food2}，我不会解释我是怎么知道的。 | On the third day {food} starts to look like {food2}. I won't say how I know.
我小时候的绰号叫「{food}」，不要问。 | My nickname as a child was “{food}”. Don't ask.
我跟人赌「{food}」和「{food2}」哪个滚得比较快，我输了一只鞋。 | I bet on which rolls faster, {food} or {food2}. I lost a shoe.
昨晚梦见一条「{food}」做的河，醒来嘴巴是张开的。 | I dreamed of a river of {food}. Woke up with my mouth open.
有人拿「{food}」当枕头，说睡得很好，早上枕头不见了。 | Someone used {food} as a pillow. Slept well. By morning the pillow was gone.
如果「{food}」会说话，第一句应该是“你看什么看”。 | If {food} could talk, the first words would be “What are you looking at?”
我家的猫不吃「{food}」，但是会对它道歉。 | My cat won't eat {food}. She does apologise to it, though.
两个小孩在吵架，一个要当「{food}」，一个要当「{food2}」，没人要当国王。 | Two kids were fighting over who gets to be {food} and who gets to be {food2}. Nobody wanted to be king.
今日运势：{luck}。幸运物是{thing}。 | Today's fortune: {luck}. Lucky item: {thing}.
算命的说我会在{place2}遇见一个人，带着{thing}，我等到现在。 | A fortune teller said I'd meet someone in {place2} carrying {thing}. I'm still waiting.
占卜结果：{luck}。我再抽一次：{luck2}。好，我选第二个。 | My fortune says: {luck}. Drawing again: {luck2}. I'll take the second one.
我正在往{place2}去，听说那里的人都会用{thing}打招呼。 | I'm on my way to {place2}. I hear people there greet each other with {thing}.
有人从{place2}寄来{thing}，寄件人写着“你自己”。 | Someone sent me {thing} from {place2}. The sender's name was mine.
我写了一首诗：“啊，{thing}。啊，{thing2}。”还没写完。 | I wrote a poem: “Oh, {thing}. Oh, {thing2}.” It isn't finished.
`;
  // Each word reads right inside the lines above, in both languages.
  const LISTS = {
    who: `
一只戴领带的鸵鸟 | an ostrich in a tie
隔壁镇的镇长 | the mayor of the next town
三个穿雨衣的人 | three people in raincoats
我二舅 | my uncle
那只叫将军的猫 | that cat called the General
一台会叹气的洗衣机 | a washing machine that sighs
修水塔的双胞胎 | the twins who fix the water tower
一个自称国王的人 | a man who says he's a king
两只很有礼貌的老鼠 | two very polite rats
一位迷路的邮差 | a lost postman
卖梯子的老太太 | the old lady who sells ladders
一头近视的骆驼 | a short-sighted camel
废车场的看门人 | the keeper of the scrapyard
一支只有两个人的乐队 | a two-man band
我以前的老师 | my old teacher
一个从不脱帽子的牙医 | a dentist who never takes off his hat
一群下班的机器人 | a group of robots after work
那个养蜜蜂的女孩 | the girl who keeps bees
一只会开门的山羊 | a goat that can open doors
自称来自未来的卖饼人 | a pancake seller who says he's from the future
沉默的消防队长 | the silent fire chief
一对正在搬家的蜗牛 | a pair of snails moving house
打瞌睡的灯塔管理员 | the sleepy lighthouse keeper
一个背着门走路的人 | a man who carries his own door
合唱团的全体低音 | every bass in the choir
一个数沙子的小孩 | a child who counts sand`,
    did: `
开了一场音乐会 | gave a concert
举办了赛跑，自己得了第二名 | held a race and came second
种了一整排灯泡 | planted a whole row of light bulbs
跟自己下棋，还吵了起来 | played chess alone and ended up in an argument
搭了一座没有台阶的楼 | built a tower and forgot the stairs
睡了整整四天 | slept for four whole days
教乌鸦唱歌 | taught the crows to sing
卖起了二手影子 | started selling second-hand shadows
把月亮画圆了 | painted the moon round again
用汤匙挖了一条河 | dug a river with a spoon
开了一间只收故事的旅馆 | opened an inn that only takes stories as payment
给每块石头戴上帽子 | put a hat on every stone
找到了一扇会打喷嚏的门 | found a door that sneezes
办了一场给鞋子的婚礼 | held a wedding for a pair of shoes
跳舞跳到鞋底冒烟 | danced until the shoes were smoking
跟风签了一份合约 | signed a contract with the wind
织了一条看不见尾巴的围巾 | knitted a scarf with no end
煮了一锅谁都不敢掀盖的汤 | cooked a soup nobody dares to open
宣布从此只倒着走 | announced it was backwards walking only from now on
把钟拨慢，说大家太急了 | turned the clocks back because everyone was in too much of a hurry
弄丢了一整个星期二 | lost an entire Tuesday
收养了一朵云 | adopted a cloud
对着日落鼓掌 | applauded the sunset
成立了午睡俱乐部 | founded a napping club
赢了一场瞪眼比赛 | won a staring contest
用罐头堆出了一座城 | built a city out of tin cans`,
    place: `
旧加油站 | at the old petrol station
断桥上 | on the broken bridge
水塔顶上 | on top of the water tower
废车场 | in the scrapyard
干掉的游泳池里 | in the empty swimming pool
地铁站的月台 | on the subway platform
没有门的图书馆 | in the library with no doors
三号沙丘 | on Dune Number Three
倒掉的摩天轮旁边 | next to the fallen Ferris wheel
沉默的钟楼里 | inside the silent bell tower
一辆停了五十年的巴士里 | on a bus that's been parked for fifty years
长满苔藓的电影院 | in the mossy cinema
沙漠里的灯塔 | at the lighthouse in the desert
空的动物园 | in the empty zoo
铁轨的尽头 | at the end of the railway line
仙人掌园 | in the cactus garden
那口会回话的井边 | by the well that answers back
没有月台的车站 | at the station with no platform
旧银行的金库里 | in the vault of the old bank
学校的屋顶 | on the school roof`,
    place2: `
看不见的城 | the Invisible City
盐湖镇 | Salt Lake Village
倒影谷 | Mirror Valley
第九号绿洲 | Oasis Number Nine
铁锈港 | Rust Harbour
没有影子的村子 | the village with no shadows
风的背面 | the far side of the wind
纽扣山 | Button Mountain
旧机场 | the old airport
月亮下面那座岛 | the island under the moon
回声镇 | Echo Town
星期三市场 | the Wednesday Market`,
    thing: `
一把会唱歌的雨伞 | an umbrella that sings
半副老花镜 | half a pair of reading glasses
一只左脚的靴子 | one left boot
一罐昨天的风 | a jar of yesterday's wind
一颗很有主见的纽扣 | a button with strong opinions
没有数字的钟 | a clock with no numbers
一张去海边的旧车票 | an old ticket to the seaside
会咬人的梳子 | a comb that bites
一本只有结局的书 | a book with nothing but the ending
三根弯掉的叉子 | three bent forks
一枚两面都是正面的硬币 | a coin with two heads
一双太大的手套 | a pair of gloves that are too big
别人的家庭合照 | somebody else's family photo
一只上了发条的甲虫 | a wind-up beetle
不会融化的雪球 | a snowball that never melts
一块写着“等我”的木牌 | a wooden sign saying “wait for me”
一串没有锁的钥匙 | a ring of keys with no locks
一只很轻的铁锅 | a very light iron pot
一封没拆开的信 | an unopened letter
半块月亮形状的肥皂 | half a bar of moon-shaped soap
一把少了一根弦的琴 | a fiddle missing one string
一顶会漏水的头盔 | a helmet that leaks
一个装满哈欠的盒子 | a box full of yawns
最后一张贴纸 | the very last sticker`,
    luck: `
宜慢走，忌回头 | walk slowly, don't look back
会有人对你说真话，请先坐好 | someone will tell you the truth, so sit down first
今天的麻烦比昨天小一号 | today's trouble is one size smaller than yesterday's
适合原谅一把椅子 | a good day to forgive a chair
会捡到东西，也会掉东西，打平 | you'll find something and lose something, so call it even
有一只鸟会认错你 | a bird will mistake you for somebody else
宜吃饱，忌想太多 | eat well, don't think too much
左边口袋有惊喜 | there's a surprise in your left pocket
会想起一个很久没见的人 | you'll think of someone you haven't seen in years
大吉，但是要等到晚上 | very lucky, but not until tonight
适合把话说出来 | a good day to finally say it
今天的风站在你这边 | the wind is on your side today
宜洗碗，忌许诺 | wash your dishes, make no promises
会有人夸你的鞋子 | someone will praise your shoes`
  };

  // ---- Two people standing close: the first line gets an answer. A | A ;; B | B ----
  const PAIRS = `
今天天气不错。 | Nice weather today. ;; 你说的是哪一块天气？ | Which bit of it do you mean?
你看我干什么？ | What are you looking at? ;; 你头上有只鸟。 | There's a bird on your head.
我们是不是见过？ | Haven't we met? ;; 见过，你还欠我一个故事。 | We have. You owe me a story.
我饿得可以吃下一头牛。 | I could eat a whole cow. ;; 刚才那头牛听到了，它走了。 | The cow heard you. It's left.
你相信命运吗？ | Do you believe in fate? ;; 我相信晚饭。 | I believe in dinner.
我好像忘了什么。 | I feel like I've forgotten something. ;; 裤子？没有，裤子在。那没事。 | Trousers? No, they're on. You're fine.
你走路怎么没有声音？ | Why don't you make any noise when you walk? ;; 我的鞋底掉了。 | My soles fell off.
借过借过！ | Excuse me, coming through! ;; 你站着没动啊。 | You're standing still.
你说外面还有别的城吗？ | Do you think there are other cities out there? ;; 有，那边的人也在问一样的话。 | Yes. And someone over there is asking the same thing.
我决定改过自新。 | I'm turning over a new leaf. ;; 上礼拜那片叶子呢？ | What happened to last week's leaf?
猜我手里是什么。 | Guess what's in my hand. ;; 我不猜，上次是蜘蛛。 | No. Last time it was a spider.
你有没有听到音乐？ | Can you hear music? ;; 那是我的肚子。 | That's my stomach.
人为什么要吃饭？ | Why do people eat? ;; 因为汤匙会寂寞。 | So the spoons don't get lonely.
我以前很有钱。 | I used to be rich. ;; 我以前很高。 | I used to be tall.
你的围巾真好看。 | That's a lovely scarf. ;; 这是窗帘。 | It's a curtain.
我刚刚许了一个愿。 | I just made a wish. ;; 实现了吗？我还在这里啊。 | Did it come true? I'm still here, you know.
不要告诉别人我来过。 | Don't tell anyone I was here. ;; 请问你是谁？ | Who are you?
我觉得有人在跟踪我。 | I think somebody's following me. ;; 是我，你的包开了。 | That's me. Your bag's open.
末日那天你在做什么？ | What were you doing when the world ended? ;; 晾衣服，到现在还没干。 | Hanging out the washing. It still isn't dry.
往海边怎么走？ | Which way to the sea? ;; 往前走，等一万年。 | Straight on, then wait ten thousand years.
你会不会觉得今天特别长？ | Doesn't today feel really long? ;; 今天跟昨天一样长，是你比较短。 | It's as long as yesterday. Maybe you're shorter.
我在减肥。 | I'm on a diet. ;; 你嘴边那个是什么？ | Then what's that on your chin?
你那只猫会抓老鼠吗？ | Does your cat catch mice? ;; 会，抓来当朋友。 | Yes. To make friends with them.
你要去哪里？ | Where are you going? ;; 跟你走反方向，刚刚决定的。 | The opposite way from you. I just decided.
嘿，你的鞋带开了。 | Hey, your shoelace is undone. ;; 我穿的是拖鞋。 | I'm wearing slippers.
我可以坐你旁边吗？ | May I sit next to you? ;; 可以，不过这里是街上。 | Sure. But this is a street.
谢谢你昨天帮我。 | Thanks for helping me yesterday. ;; 那不是我，不过不客气。 | That wasn't me. But you're welcome.
我讲个笑话：从前有一碗面。 | Here's a joke: once there was a bowl of noodles. ;; 然后呢？……它被你吃了，对吧。 | And then? ... You ate it, didn't you.
`;
  // One bank per speaker and observed situation. Each pair is one authored line.
  const enLife = g.RIFT_I18N?.lang === 'en';
  g.RIFT_LIFE_LINES = Object.fromEntries(`
1.open|老板，借我一小块柜台写几个字。|Boss, let me borrow a corner of your counter to write.|手上的煤灰拍干净了，纸上还是有个指印。|I dusted off my hands. Still left a thumbprint.|我把话写在工钱袋背面了。|I wrote this on the back of my pay envelope.|矿灯还亮，够写完这几行。|My lamp has enough light for a few lines.
1.miss|上回就没赶上，今天又晚了一步。|Missed it last time. Too late again.|这饭盒怎么拎来的，怎么拎回去。|Taking my lunch tin home just as I brought it.|空肚子下坡，腰带得往里扣一格。|Downhill on an empty belly. Belt in one notch.|看来得把吃饭的钟拨快点。|Better set my dinner bell a little early.
1.back|饭盒这回总算有点分量了。|Finally some weight in my lunch tin.|上回记在心里那一口，今天补上了。|Got that bite I missed last time.|没白绕这段路，值了。|Worth every step of the detour.|这下能把腰带放松一格了。|Time to let my belt out a notch.
1.favorite|闭着眼都知道，要点上回那道。|I could order my usual with my eyes shut.|这口味，拿个满矿车我也不换。|Wouldn’t trade that taste for a full mine cart.|我这饭盒快腌入味了。|My lunch tin’s starting to taste of it.|手指头自己就往菜单那一行去了。|My finger went straight to that line again.
1.saving|多出来的零钱，正好补个帽扣。|Enough change to fix my hat clasp.|我还以为自己数钱数错了。|Thought I’d counted my coins wrong.|下工这顿省了点，心里敞亮。|Saved a bit on supper. Feels good.|这回口袋里还能听见响。|Still a jingle in my pocket.
1.slow|等得我把饭盒上的凹坑都数完了。|Counted every dent in my tin waiting.|肚子敲起了开工锣，饭还没到。|My belly rang the shift bell before the food came.|菜还没来，我先把筷子磨亮了。|Polished my chopsticks waiting for dinner.|等菜比等升降笼还磨人。|Waiting for food takes longer than the cage lift.
1.smooth|上回干等，今天连袖子都没卷好。|Last time I waited. Today I barely got my sleeves up.|这速度，饭点不用再提前跑了。|At this pace I can stop racing to lunch.|今天这顿没耽误工夫。|No time lost at lunch today.|比上回利索，我这块怀表作证。|Quicker than last time. My watch can vouch for it.
1.try|换个吃法，嘿，还真挑对了。|Tried something else. Good pick!|差点又照旧点，幸好改了主意。|Nearly ordered the usual. Glad I changed my mind.|这道新口味也顶得住一班工。|This one could see me through a shift too.|矿脉要多探，菜单也是。|Pays to explore a seam. Same goes for menus.
1.rest|上次那一口，我先缓缓。|Need a break from that last one.|这回先看看别的，别急着照旧做。|Let me look around before you make the usual.|今天想换换口，舌头有意见了。|My tongue’s filed a complaint. Time for a change.|那份我得想想再点。|I’ll think twice before ordering that again.
1.recover|上回皱了眉，这回碗底都刮干净了。|I frowned last time. Scraped the bowl clean today.|同一道菜，这次我肯再吃一碗。|Same dish. This time I’d have seconds.|给它第二次机会，算我押对了。|Glad I gave it another shot.
1.rise|原先那把零钱不够付了。|My usual handful of coins fell short.|这道菜得多挖几铲才挣得回来。|A few more shovelfuls to pay for that dish.|下回得重算饭钱了。|Time to redo my dinner budget.
2.open|这张纸的另一面画着海。|There’s a sea on the back of this card.|纸角有点卷，拿杯子压一压吧。|The corner curls. Try a cup on it.|本来想画给你看，还是写吧。|I meant to draw this. Words will do.|给你留个小小的岸边消息。|A little news from the shore.
2.miss|想吃的那一页，又只能画个空盘子。|Another empty plate on my sketch page.|又没点到。画里的倒是一直冒着热气。|Missed it again. Still steaming in my drawing.|走到门口都想好怎么画了，可惜。|Had the picture planned by the door. Pity.|我给那道菜留的空白还在等呢。|That blank space for the dish is still waiting.
2.back|终于能给空盘子上色了。|Finally, some color on that empty plate.|今天这页不用留白了。|No blank space on today’s page.|我想了好久的味道，今天才知道猜对没有。|Today I found out if I’d imagined the taste right.|这次没有扑空，得画一颗太阳。|Got it this time. That deserves a little sun.
2.favorite|每回说先画再吃，都只画到空盘子。|Every time I try to draw it first, I end up drawing an empty plate.|菜单翻一圈，还是回到这里。|All around the menu and back to this.|光念菜名，我都知道该挑哪支笔。|I hear the name and know which pencil to pick.|再画一遍吧，我还没吃腻呢。|Another sketch. Still not tired of it.
2.saving|省下来的钱够我攒一支新笔了。|A little more toward a new pencil.|今天的价签看着顺眼多了。|I like the look of today’s price tag.|我偷偷把找回来的零钱数了两遍。|I counted my change twice, just in case.|旧菜单上那个数，该擦掉了。|Time to erase the old price in my sketch.
2.slow|等菜时，连窗框的裂纹都画完了。|I drew every crack in the window frame while waiting.|纸上那碗都凉了，真的才来。|The bowl in my sketch went cold before the real one came.|等了好久，画纸都快用完了。|Such a wait. Almost ran out of paper.|要是菜也能顺着潮水快点来就好了。|Wish dinner came in as fast as the tide.
2.smooth|今天才画了个圆，菜就到了。|One circle and my meal was here.|上回画完一页，今天只来得及落款。|A whole page last time. Just a signature today.|这回用不着画画打发时间了。|No need to sketch away the wait today.|比上回快，连等菜的姿势都没摆好。|Faster this time. I barely settled in.
2.try|换了道菜，画纸上也多了一种颜色。|New dish, new color on my page.|上次那道有伴了，我喜欢这份。|My old favorite has company. I like this one.|今天随手指的地方，得画颗星。|A star where my finger landed today.|换个口味像拐进没走过的小巷，真好。|A new flavor is like finding a lovely side street.
2.rest|这回想翻到菜单背面看看。|I’ll turn the menu over this time.|那一页先合上，过阵子再说。|Closing that page for a while.|上次那道菜，我还没学会喜欢。|I haven’t learned to like that dish yet.|今天绕开上次画圈的地方吧。|Skipping the spot I circled last time.
2.recover|上回画的苦脸，今天改成笑脸了。|That frown in my sketch is a smile now.|同一道菜，今天我舍不得放笔画它了。|Same dish. Too good to stop and draw today.|我把上次打的叉擦掉啦。|I erased that cross I drew last time.
2.rise|上回画的价牌，今天对不上了。|My sketch of the old price is out of date.|想吃这一份，下次得少买点颜料。|Less paint money if I order this again.|钱包轻了一点，比上次轻。|My purse feels lighter than last time.
3.open|留言开始。我把日期写在背面了。|Message begins. Date on reverse.|笔尖校准完毕。|Pen tip calibrated.|本页属于私人记录，可以给你看。|A private entry. You may read it.|今天不用印章，试试签名。|Trying a signature instead of a stamp.
3.miss|愿望清单没有缩短。|Wish list unchanged.|检索结束。想吃的那一项仍是灰色。|Search complete. My choice is still greyed out.|又没点到。重试键有点发烫。|Missed again. Retry button running hot.|我给空盘子编了个临时编号。|Assigned a temporary number to the empty plate.
3.back|愿望清单可以划掉一行了。|One line off the wish list.|重试成功。谢谢你没有删除这个选项。|Retry successful. Thanks for keeping this option.|空盘子的编号终于可以回收了。|Empty plate number released for reuse.|想吃和吃到，今天这两格都打了勾。|Wanted it. Got it. Both boxes checked.
3.favorite|每次运行点餐程序，答案都一样。|My ordering routine keeps returning the same answer.|已排查。重复点餐并非故障。|Checked. Repeat orders are intentional.|请别清除这条缓存。|Please keep this entry cached.|我给这道菜设了一个快捷键。|Assigned a shortcut to this dish.
3.saving|重新验算过了，确实有结余。|Recalculated. A surplus indeed.|价格变小了，满意度没有。|Lower price. Satisfaction undiminished.|找零槽今天比上回重。|The change tray weighs more today.|省下的钱归到下次来访一栏。|Savings allocated to my next visit.
3.slow|等餐期间，我完成了一轮自检。|Completed a self-test waiting for my meal.|差一点进入省电模式。|Almost entered power-saving mode.|计时器没坏。刚才确实等了很久。|Timer functional. That really was a long wait.|下次等餐要带块备用电池吗？|Should I bring a spare battery next time?
3.smooth|今天没等到自检结束，饭就来了。|Dinner beat the self-test today.|等待时间回到舒适范围。|Wait back within comfortable limits.|这次不必启用备用电池了。|No spare battery needed this time.|比上回快。正在下调预计等待时间。|Faster. Revising my wait estimate downward.
3.try|手动改选成功，值得保存。|Manual override successful. Worth saving.|新口味已加入可重复执行列表。|New flavor added to repeatable tasks.|我把今天的选择另存了一份。|Saved today’s choice in a new file.|原来菜单往下滚还有惊喜。|Scrolling down revealed a pleasant surprise.
3.rest|上次的选择暂时移出队列。|Last choice temporarily dequeued.|请先关闭一键复购。|Disable one-tap reorder for now.|我的味觉传感器申请换一份。|Taste sensors request an alternative.|这道菜的重试时间还没到。|Retry interval not over yet.
3.recover|复测通过。这次的结果很好。|Retest passed. Excellent result.|同一菜名，评价上调。|Same name. Rating upgraded.|上次的警报可以解除了。|Clearing the previous alert.
3.rise|旧预算不足，已补上差额。|Old budget exceeded. Difference covered.|价格变动已记录。下次带更多零钱。|Price change logged. More coins next time.|核对完毕，涨的是菜价，没有少找钱。|Verified. Higher price, correct change.
14.open|孩子，这张纸是从针线盒底翻出来的。|Dear, I found this paper under my sewing kit.|我缝好最后一针，才想起还没给你写。|One last stitch and I remembered to write.|字写得大些，免得你凑近看。|Big letters so you needn’t squint.|坐下来歇脚，顺道写几句。|A few lines while I rest my feet.
14.miss|嘴馋了好几回，还是没吃上。|Craved it several times. Still no luck.|我这双慢脚，又错过了。|These slow feet missed it again.|先把想吃的记在手绢角上。|I’ll knot my hankie to remember what I want.|空着肚子走，路像是长了些。|The walk feels longer on an empty stomach.
14.back|我手绢上那个结，今天能解开了。|I can undo that knot in my hankie now.|念叨了这么久，总算吃到了。|All that wishing, and finally a taste.|好在这双脚又带我来了。|Glad these feet brought me back.|今天没白走，连回去的路都短了。|Worth the walk. Even the road home feels shorter.
14.favorite|你看，我连菜单都不用翻了。|See? I don’t even need the menu now.|还是那个味儿，我认得。|I’d know that taste anywhere.|人上了岁数，舌头倒记得牢。|I get older. My tongue remembers perfectly.|这道我想抄在常用的那一页。|This belongs on my well-thumbed page.
14.saving|荷包里多剩了点，够买线了。|A little extra in my purse for thread.|钱我都备好了，倒又收回去一些。|Had the coins ready. Put some back.|同一道菜，今天少掏了钱。|Same dish, fewer coins today.|这下零钱袋的补丁还没白缝。|Good thing I patched my coin purse.
14.slow|等菜时，披肩的流苏都捋顺了。|Straightened every fringe while waiting.|等得腿都坐麻了，孩子。|My legs went numb waiting, dear.|早知要等这么久，就带针线来了。|Had I known, I’d have brought my sewing.|今天这顿，得有点耐心才吃得上。|Today’s meal took some patience.
14.smooth|今天不用边等边打盹啦。|No nap needed while waiting today.|才把披肩搭好，饭就来了。|Barely settled my shawl before dinner came.|上次等得久，今天倒是我慢了。|Waited last time. Today I was the slow one.|今天这顿吃得舒心，没叫我久等。|A pleasant meal without the wait today.
14.try|换了道菜，倒把馋虫勾出来了。|That change woke up my appetite.|老吃一样的，差点错过这份好。|Nearly missed this by always ordering the same.|我这老口味，也能添个新花样。|A new pattern for these old tastes.|今天这道也好，往后轮着吃。|This one’s good too. I’ll alternate.
14.rest|上回那份，还是让嘴巴歇两天吧。|Giving my taste buds a rest from that one.|今天先挑点别的，孩子。|Something else today, dear.|上次没吃惯，改天再试。|Wasn’t quite my taste. Another day.|别照上次的做，我再想想。|Not the usual. Let me think.
14.recover|上次还嘀咕呢，今天吃得挺香。|I grumbled last time. Lovely today.|幸好没把这道从小本上划掉。|Glad I kept it in my little book.|这一口，倒把上回的遗憾补上了。|That bite made up for last time.
14.rise|下回出门，得多带些零钱。|More coins in the purse next time.|今天得把荷包底也翻一翻了。|Digging deeper in my purse today.|这道菜的钱，我得重新记一笔。|I’ll update the price in my book.
3.tip|她信上的字有点歪，菜名却很清楚。|The letters tilted, but the dish name was clear.|按她的指示找到了。好吃。|Found it by following her instructions. Delicious.|下封回信，终于有味道可写了。|At last I have a flavor to write back about.
14.tip|那一行小字，比菜单还管用。|That tiny line was better than a menu.|我照着信点的，没认错字吧？|I ordered from the letter. Did I read it right?|原来他惦记的是这一口。|So this is the taste he missed.
5.sea|老板，一直在找海的那个粉发姑娘，在你店里吃了「{0}」。她给我捎来一张纸，写着菜名，旁边还画了条小鱼。|The pink-haired girl who’s been looking for the sea tried your “{0}”. She sent me a note from your diner with the name of the dish and a little fish drawn beside it.
5.word|粉发姑娘把你家的菜画给我看了。那条小鱼，我一看就喜欢。|The pink-haired girl drew me a picture of your cooking. I love that little fish.
17.route|我在给过路人画地图。{0}和{1}都向我推荐了你的餐厅，我就在店门口的位置画了只饭碗。|I'm drawing a map for travelers. {0} and {1} both recommended your diner, so I drew a little bowl to mark your door.
17.word|手画的饭碗比坐标好认。|A sketched bowl beats coordinates.|给你标的是饭碗，不是补给箱。|I marked you with a bowl, not a supply crate.|这个路口，往有饭香的方向走。|At this fork follow the smell of dinner.
8.route|地图机器人给了我一张新地图，用一只饭碗标出了你的餐厅。以前我从天上总看不清招牌，这回顺着碗边那条弯路，一眼就认出了你家。|The map robot marked your diner with a little bowl on my new map. I could never read your sign from the air, but today I followed the bend beside that bowl and spotted your place right away.
8.word|在空中找路靠地标，落地了靠鼻子。|Landmarks in the air. My nose on the ground.|这家店是我认得最牢的坐标。|This is the one fix I never forget.|我在航线边上画了双筷子。|I drew chopsticks by my flight path.
butcher.stock|车上最顺手那一筐，给你留着了。|The easiest basket to reach is yours.|这回刀还没收，我就先给你分了份。|Set yours aside before I put my knife away.|挑货先看第一筐，省得翻到车底。|Check the first basket. No digging needed.
fisher.stock|你要的那样放在船头，靠岸先卸。|Yours goes up front. First off the boat.|我在你那筐上打了个水手结。|Tied a sailor’s knot on your basket.|潮水催得紧，先把你常买的装了。|Tide was turning. Packed your usual first.
herbalist.stock|我用草绳捆了一份，绳头露在外头。|I left the end of the grass cord sticking out for you.|压箱底怕闷，给你放在了最上面。|It needs air. Yours is on top.|这包我另裹了层纸，给你认。|I gave yours an extra paper wrapping so you can spot it.
spice.stock|给你那包扎了红线，别跟散装的混了。|Yours has red thread. Keep it apart from the loose goods.|瓶瓶罐罐太多，你的先摆出来。|Too many jars. I put yours out first.|这袋封了两道口，免得串味。|Double sealed to keep the aroma.
carpenter.stock|给你留的那份，捆在木架外侧。|Your bundle is tied outside the rack.|装车时给你空了个格子，刚好放下。|Left a space on the cart. Just fits.|这件不用翻车厢，我单独码好了。|No digging in the cart. Stacked it separately.
blackmarket.stock|货单最上面那行，你懂的。|First line. You know the one.|认准那个折角，翻开就是你的。|Find the folded corner. Yours is there.|省得你再问，我把它挪到前面了。|Saved you the question. Moved it up front.
*.slow|那顿等得有些久|A long wait|饭还没上桌的时候|Before the food came|写在等餐之后|After waiting
*.smooth|这次快多了|Much quicker|今天的厨房|Today in the kitchen|没白再来|Worth coming back
*.try|换一道试试|A different order|多了个选择|Another choice|下一顿有点难选了|Two good options
*.rest|先换换口味|A change of taste|我想再挑挑|Let me choose again|那一口|About that bite
*.recover|再试一次的结果|A second chance|这次不一样|Different this time|幸好我又点了|Glad I tried again
*.rise|饭钱得重算|A new lunch budget|多带几枚零钱|A few more coins|价牌上的变化|On the price tag
*.miss|没点到的那道菜|What I missed|空着手回去|Leaving empty-handed|下一趟还有吗？|Maybe next time?
*.back|这次吃上了|Finally on my plate|没白来|Worth the trip|惦记的那一口|The bite I missed
*.favorite|老样子|The usual|菜单上的记号|A mark on the menu|想多吃几回|Coming back for more
*.saving|今天少花了钱|A little change left|找回来的零钱|Coins back|同一道菜|The same dish
*.tip|有人推荐了这道菜|A recommendation|照着信点的菜|Ordered by letter|信纸的边角|In the margin
*.stock|专门给你留了货|Set aside for you|先看看第一格|Check the first slot|这趟带了老货|A familiar delivery
*.sea|粉发姑娘画给我的海|The sea on a scrap of paper
17.routeTitle|我把你的餐厅画进地图了|I put your diner on the map
8.routeTitle|从天上找到你的餐厅了|I spotted your diner from the air
*.receipt|今天点了「{0}」，花了 {1} 金。|I ordered “{0}” today for {1} gold.|「{0}」那一份，我付了 {1} 金。|My “{0}” came to {1} gold.|账上记的是「{0}」，{1} 金。|The bill reads “{0}”, {1} gold.|这一顿的 {1} 金，花在了「{0}」上。|I spent my {1} gold on “{0}”.
*.previous|上回这道菜要 {0} 金。|Last time it cost {0} gold.|同样一份，上次付的是 {0} 金。|The same order was {0} gold last time.|我还记得上次的价钱，{0} 金。|I remember paying {0} gold before.
*.order|最近有 {0} 趟，你从我这里买走了 {1} 份{2}。|Over {0} recent visits you bought {1} portions of {2} from me.|{2}我记得，你分 {0} 趟收了 {1} 份。|I remember the {2}. You took {1} over {0} trips.|翻过货单了。{0} 趟合起来，{2}卖给你 {1} 份。|Checked my receipts. I sold you {1} portions of {2} in {0} trips.
*.new|前一顿是「{0}」。|My previous order was “{0}”.|上回挑的还是「{0}」。|Last time I chose “{0}”.|「{0}」是上一顿。|I had “{0}” last time.
1.breadth|吃饭也能轮班了，这几样我都乐意轮着吃。|A rotation for dinner too. Happy with every shift.|菜单上那几道，谁顶谁的班都成。|Any of those dishes can cover the shift.|最近我这饭盒里，花样还真不少。|Quite a range in my tin lately.
2.breadth|最近几顿摆一起，够画满一张明信片。|My last few meals would fill a postcard.|再这么吃，颜料得多带几盒。|I’ll need more colors if I keep this up.|原来我也会舍不得只挑一样。|Never thought I’d want them all.
3.breadth|常用清单过长。我拒绝精简。|Favorites list too long. Pruning refused.|抽签模块终于派上用场了。|At last, a use for the random picker.|有好几道并列第一。排序失败。|Multiple first places. Sort failed.
14.breadth|一道换一道，嘴巴也跟着逛了趟集市。|That variety took my taste buds to market.|这几份我都想学，得找张大点的纸。|I’d learn them all. Need a bigger sheet.|哪样都好，明天再烦恼吃什么。|All lovely. Tomorrow I can worry about choosing.
1.streak|点同一道都快成下工的规矩了。|Ordering this has become my end-of-shift ritual.|这味道，能当我下工的铃声。|That taste is my end-of-shift bell.|每趟都点这个，饭盒的盖子都认识它了。|Even the lid knows what’s coming.
2.streak|同一个盘子也能画很多遍的。|I can draw the same plate over and over.|我这几页像把一张画复印了好多次。|These pages look like copies of one drawing.|要不要拿这道菜画一套小连环画？|Maybe a whole comic about this dish?
3.streak|检查过了。不是同一张收据打印了好几遍。|Checked. Not a receipt printer loop.|我的点餐记录特别容易压缩。|My order history compresses very well.|连续相同的输入，连续满意的输出。|Same input. Consistently pleasing output.
14.streak|一连吃了这么些回，倒像在家开饭了。|All these meals feel like eating at home.|这味道在我披肩上都快洗不掉了。|That smell’s almost part of my shawl.|我若说照旧，你多半就知道了。|Bet you know what my usual means by now.
1.switch|老搭档有了替班的，我得重新排个饭表。|A stand-in for my usual. New meal roster needed.|真没想到，后来这一份追上来了。|Never expected the newcomer to catch up.|两样轮着吃，下工都有盼头。|I look forward to either after work.
2.switch|最喜欢的那道菜，最近换了主角。|My favorite dish has a new lead.|旧画不撕，旁边留给新的。|Keeping the old sketch. The new one goes beside it.|心里的那颗星，我挪了个地方。|I moved my little star.
3.switch|常用项目的顺序已更新。第一名换了。|Favorites reordered. New leader.|原来的快捷键让给了另一道菜。|Reassigned my shortcut to a new dish.|首选项更改。保留旧选项。|New default. Keeping the previous entry.
14.switch|原来常点的那份，也该歇一歇了。|My usual can take a little rest.|这阵子呀，我换了个心头好。|A new favorite for me these days.|小本子上我又画了个圈，这次换了行。|Another circle in the notebook, on a different line.
*.breadth|菜单翻了好几页|Through the menu|挑花了眼|Spoiled for choice|这一桌的花样|A table of flavors
*.streak|又是这一份|This one again|连续点单|In a row|熟得不能再熟|An old friend
*.switch|我换了个老样子|A new usual|第一名换了|New favorite|菜单上的新记号|A fresh mark
*.several|最近喜欢的几样，写在一起是「{0}」「{1}」「{2}」。|Lately I’ve enjoyed “{0}”, “{1}” and “{2}”.|我最爱吃的三道是「{0}」「{1}」和「{2}」。|My three favorites are “{0}”, “{1}” and “{2}”.|这几顿我会再点的有「{0}」「{1}」，还有「{2}」。|I’d order “{0}”, “{1}” and “{2}” again.
*.run|我一连 {0} 顿都要了「{1}」。|I ordered “{1}” {0} meals running.|算上这顿，已经连续 {0} 回吃「{1}」了。|That makes {0} straight orders of “{1}”.|「{1}」连着点了 {0} 回，也没腻。|“{1}” {0} times in a row, and I’m not tired of it.
*.instead|从前常点「{0}」，最近却老惦记「{1}」。|I used to order “{0}”. Lately I crave “{1}”.|「{1}」现在排在「{0}」前头了。|“{1}” now outranks “{0}”.|以前的老样子是「{0}」，往后要换成「{1}」了。|My usual used to be “{0}”. Now it’s “{1}”.
*.like|最近几顿，「{0}」有 {1} 回让我吃得很开心。|I’ve enjoyed “{0}” {1} times lately.|我数了一遍，这阵子光「{0}」就有 {1} 顿吃得满意。|I counted {1} good meals of “{0}” lately.|「{0}」又点对了。最近有 {1} 回是这样。|“{0}” hit the spot again. That’s {1} times lately.
*.served|今天吃的是「{0}」。|Today I had “{0}”.|说的是你家的「{0}」。|I mean your “{0}”.|这回端来的是「{0}」。|This time it was “{0}”.|是那份「{0}」。|It was the “{0}”.
*.longMiss|我连着几趟没能点到{0}。下回该挑什么时候来？|I’ve missed out on {0} several times. When should I come?|我惦记的是{0}，前几趟都没赶上。|It’s the {0} I’ve been craving. I keep missing it.|要是又有{0}，我还想来试试。|I’d come back for another try at the {0}.
*.longBack|惦记了好些时候的{0}，今天总算吃到了。|Finally had the {0} I’ve been missing.|今天是冲着{0}来的，没白跑。|I came for the {0}. Worth the trip today.|前几趟没赶上的{0}，今天终于轮到我了。|I finally had my turn at the {0} today.
*.days|前后有 {0} 天，我都没点到想吃的{1}。|There were {0} days when I couldn’t get the {1} I wanted.|想吃{1}却没吃上，这样的日子记了 {0} 天。|I counted {0} days when I couldn’t get the {1} I wanted.
*.afterDays|找了 {0} 天的{1}，这次总算吃到了。|After {0} days of looking for {1}, I finally had some.|有 {0} 天，我没赶上{1}。今天可算等到了。|I missed the {1} on {0} days. Today I got some.
*.routeSource|{0}和{1}都提起过这里。|Both {0} and {1} mentioned this place.|我把{0}和{1}推荐的地方一对照，是同一家店。|I compared the places {0} and {1} recommended. Same diner.
*.usual|「{0}」是我这阵子的老样子。|“{0}” is my usual these days.|留个字条，说的是「{0}」。|A note about “{0}”.|这回想说说「{0}」。|A few words about “{0}”.
*.restock|上回特地留给你的是{0}，这回我把头一个货位换成了{1}。|Last time I held {0}. This time the first slot goes to {1}.|还记得上回那批{0}吗？这趟我先装的是{1}。|Remember that {0} shipment? I packed {1} first this time.
1.again_knocksFact|上次我敲饭盒叫工友来吃饭，这回换他们来催我了。今天吃「{0}」没耽误工夫，我还想趁换班再试一回。|Last time I called the crew over by tapping my tin. Now they're asking me to check again. Your “{0}” came out fast today. I'll try it once more at shift change.
1.again_shiftBellFact|工友托我再试一次「{1}」，看换班那点时间够不够。今天也赶上了。|The crew asked me to check whether we still had time for “{1}” between shifts. We do!
2.again_sketchFact|草帽爷爷问，上次我用你家的两道菜画出的海岸线，往哪儿走？今天我又吃了「{0}」，从这只碗起笔，给他续画一张。|Grandpa asked where the coastline I drew with two of your dishes goes next. I had “{0}” today and started a second postcard with that bowl.
2.again_coastFact|给草帽爷爷的第二张明信片画好啦！今天吃过「{1}」，我把它画在上次那碗「{0}」旁边。|Grandpa's second postcard is ready! Today I tried “{1}” and drew it next to the bowl of “{0}” from my last visit.
3.again_draftFact|披肩奶奶上次在回信里画了只油壶，提醒我保养关节。今天吃了你家的「{0}」，我在那张纸背面记下菜名，想推荐给她。|Granny drew an oil can in her last letter to remind me to oil my joints. I enjoyed your “{0}” today and wrote its name on the back. I think she'd like it.
3.again_inkFact|今天又尝了「{1}」，两回都好吃。我给披肩奶奶写了封推荐信，这次菜名只写在纸的左边。|I tried “{1}” again today. Two good meals, so I wrote to Granny about it. This time I kept the name on the left side of the page.
14.again_tableFact|白机器人这回只在信纸左边写了你家的「{1}」，空了半页给我。今天我照着点了一份，吃完把碗搁在纸上。|The white robot wrote “{1}” on the left of his letter and left me half a page. I ordered it today and set my empty bowl on the paper.
3.again_oilFact|我推荐披肩奶奶来吃「{1}」，她吃完把碗沿描在信纸上寄给我。今天我又点了一份，把碗放进她画的圈里。|I recommended “{1}” to Granny. She tried it and sent me an outline of her bowl. I ordered it again today and set my bowl inside her circle.
14.again_supperFact|我还留着上回给家里五个人算的饭账。今天吃「{0}」时看见「{1}」一份 {2} 金，想再替孩子们试一道。|I kept the sums from the last time I priced supper for five. Over “{0}” today I spotted “{1}” for {2} gold. Another one to try for the children.
14.again_portionsFact|今天替孩子们尝了「{1}」，一份 {2} 金，家里五个人吃得花 {3} 金。|I tried “{1}” for the children today. At {2} gold a serving it would be {3} gold for all five of us.
1.again_knocks|这回是他们催我了。|Now they're hurrying me along.
1.again_shiftBell|敲得比我还齐。|Better rhythm than mine.
2.again_sketch|得找张一样宽的纸。|I'll need a card just as wide.
2.again_coast|给爷爷的第二张。|A second one for Grandpa.
3.again_draft|这页纸舍不得换。|I want to keep this page.
3.again_ink|写完了。还剩半页。|Finished. Half a page left.
14.again_table|画得歪了点，别笑。|It's a little crooked. Don't laugh.
3.again_oil|已把回信折成半圆。|Reply folded into a semicircle.
14.again_supper|翻一面还能记好几笔。|Plenty of room on the back.
14.again_portions|我还没摸到算盘呢。|I hadn't even reached for the abacus.
*.knocks|工友们赶得上午饭吗？|Is there time for lunch between shifts?
*.shiftBell|赶上换班了|In time for shift change
*.sketch|明信片还空着半边|Half a postcard
*.coast|两道菜，一片海|Two dishes, one sea
*.draft|给奶奶的信，先用铅笔写|A note for Granny, in pencil
*.ink|我把你的菜写进了家书|Your dish made it into my letter
*.table|我照着白机器人的信点了菜|I took the white robot's advice
*.oil|奶奶的回信|Granny wrote back
*.supper|替家里五口人挑晚饭|Choosing supper for five
*.portions|算到第五碗|The fifth bowl
1.knocksFact|矿上换班只够匆匆吃一顿。今天你家的「{0}」上得快，我打算下回换班时再试一次。|We barely get time to eat between shifts at the mine. Your “{0}” came out fast today. I'll give it another try at shift change.
1.knocks|咚、咚。还差一下，等我试过再敲。|Knock, knock. One more after the trial.
1.shiftBellFact|上回说要替工友试试换班时来不来得及吃饭。今天我又点了「{1}」，吃完还有空。|I promised the crew I'd see if we could fit a meal in between shifts. I had your “{1}” again today and finished with time to spare.
1.shiftBell|听见回音了吧？明儿换班，他们认得路了。|Hear that answer? They know the way for tomorrow.
2.sketchFact|我小时候，草帽爷爷给我讲过海的故事。我想送他一张明信片，画上你家的两道海味。今天我吃了「{0}」，先画在左边。|When I was little, Grandpa in the straw hat told me stories about the sea. I'm drawing him a postcard of two seafood dishes from your diner. I had “{0}” today and drew it on the left.
2.sketch|草帽爷爷那张明信片，还得再等一等。|Grandpa's postcard needs a little longer.
2.coastFact|给草帽爷爷的明信片画好啦！上回我画了你家的「{0}」，今天又尝了「{1}」，把它画在旁边。|I finished the postcard for Grandpa in the straw hat! I'd already drawn your “{0}”. Today I tried “{1}” and drew it alongside.
2.coast|这就给爷爷送去。|Off to Grandpa with it.
5.shore|粉发姑娘寄来一张明信片，画的是你家的两道菜。两只碗挨在一起，竟画出了一片海。|The pink-haired girl sent me a postcard of two dishes from your diner. She turned the rims of two bowls into a coastline.
3.draftFact|我每周都给披肩奶奶写信。今天吃了你做的「{0}」，好吃得想把菜名写给她。|I write to Granny every week. I enjoyed your “{0}” so much today that I want to recommend it to her.
3.draft|她会把信读很多遍。不能只凭一次。|She reads letters many times. One trial won't do.
3.inkFact|上回吃完「{1}」，我就想推荐给披肩奶奶。今天特地又来点了一份，还是一样好吃。|I wanted to tell Granny about your “{1}”. I came back for a second taste today, just to be sure. It was every bit as good.
3.ink|墨干了，可以寄了。|Ink dry. Ready to send.
14.tableFact|白机器人在信里夸你家的「{1}」，菜名写得好大，我没戴眼镜都看得清。今天来尝过，才知道他为什么特地写给我。|The white robot recommended your “{1}” in letters so big I could read them without my glasses. I tried it today, and now I see why he made such a fuss about it.
14.table|天冷了，该擦油的可别忘了。|Cold weather. Don't forget the oil.
3.oilFact|我把你家的「{1}」推荐给披肩奶奶。她尝了，回信却先问我天冷有没有给自己擦油，还画了只小油壶。|I told Granny about your “{1}”. She tried it, but the first thing she asked in her reply was whether I'd oiled my joints for the cold. She even drew me an oil can.
3.oil|检查完毕。纸上的油壶不会漏。是我把纸弄湿了。|Inspection complete. Paper oil cans do not leak. I got the page wet.
14.supperFact|老板，我每天得张罗五个人的晚饭，家里还有几个正长身体的孩子。今天吃「{0}」时，我看见「{1}」一份 {2} 金。|I've got five mouths to feed at supper, including some growing children. While I was eating your “{0}” today, I noticed “{1}” on the menu for {2} gold.
14.supper|站在门口喊一声，得把跑过来的都算上。|When I call from the door, I count everyone who comes running.
14.portionsFact|上回说要替孩子们试菜，今天我来吃了「{1}」。一份 {2} 金，家里五个人都吃这道，就得 {3} 金。|I came back to try “{1}” for the children today. At {2} gold a serving, it would cost {3} gold to feed all five of us.
14.portions|小的那只碗也算一整份。长身体呢。|A full portion even for the smallest bowl. Growing child.
*.savingEnd|谢谢你把价钱调低了。照这个价，我能多来几回。|Thanks for bringing the price down. At this price I can come by more often.|今天结账时才发现便宜了。省下的钱，我留着下回再来。|I only noticed the lower price when I paid. I'll put the change toward my next visit.
*.riseEnd|我还是喜欢这道菜，只是按现在的价钱，得重新算算一周能来几回了。|I still love this dish. At the new price I'll have to work out how often I can afford it.|涨价后我也点了一份。要是菜单上还有便宜些的选择就好了。|I still ordered it at the higher price. I'd love a cheaper option on the menu, too.
*.breadthEnd|这三道换着吃，我连着来几天也吃不腻。希望都能留在菜单上。|I could happily take turns eating those three all week. I hope you'll keep them on the menu.|想告诉你，多几道选择真好。每次进门我都有点期待。|I wanted you to know how much I like having a choice. I look forward to seeing what's on the menu.
*.streakEnd|这么多回还没吃腻，得来夸夸做这道菜的人。|I'm still not tired of it. Please give my compliments to the cook.|次次都好吃。要是哪天打算换菜单，能留下这道吗？|It's been good every time. If you change the menu, could you keep this one?
*.switchEnd|下回我再说「老样子」，指的就是「{0}」了。|Next time I ask for my usual, I mean “{0}”.|谢谢你让我找到了新的心头好。|Thanks for giving me a new favorite.
1.favoriteEnd|下工的时候，想起你家有这道菜，脚底下都快了几分。可别撤掉它。|I walk a little faster after my shift when I know you're serving it. Please keep it on the menu.
2.favoriteEnd|我每次都想先画下来，可一拿起笔，盘子早空了。替我谢谢厨师呀。|I keep meaning to draw it. By the time I reach for my pencil, the plate is empty. Thank the cook for me!
3.favoriteEnd|我把它放在最爱吃的菜里，排第一。请转告厨师。|I've put it at the top of my favorites list. Please tell the cook.
14.favoriteEnd|每次吃都觉得像回家一样。孩子，这手艺可得留着。|Every bite feels like home. Hold on to that recipe, dear.
1.smoothFact|上回等饭等得急，今天这份「{0}」倒是上得快。我连袖子都没卷好，饭就来了。谢谢你惦记着我们换班赶时间。|I had a long wait last time. Today my “{0}” arrived before I'd rolled up my sleeves. Thanks for getting it to me so fast between shifts.
2.slowFact|上回等了好久，今天等「{0}」时，我连窗框上的裂纹都画完了。老板，下回能不能快一点？|Last time I had quite a wait. Today I finished drawing every crack in the window frame before my “{0}” arrived. Could you speed things up a little?
3.recoverFact|上次的「{0}」不合胃口。今天我又试了一次，很好吃。已更正记录，特地写信告诉你。|I didn't enjoy “{0}” last time. I tested it again today. Delicious. I've corrected my records and thought you should know.
14.tryFact|上回我吃了「{0}」。今天换了「{1}」，也好吃。孩子，帮我问问厨师，这道以后还做不做？|I had “{0}” last time, dear. Today I tried “{1}” and loved it too. Do you think the cook will keep making it?
*.detour|地图没错，菜单变了|Right map, new menu|在纸条旁添一行|A note in the margin
*.retry|两行菜名都打了勾|Both dishes checked off|一直没丢的地图|The map I kept
*.detourFact|{2}圈的「{0}」不在菜单上。我改吃了「{1}」，把名字写在旁边了。|The “{0}” marked by {2} was off the menu. I tried “{1}” and wrote it alongside.|原本照着{2}的纸条来找「{0}」，今天没挂出来。倒是尝了「{1}」。|I came for “{0}” on a tip from {2}. It was off the menu so I tried “{1}”.
*.retryFact|上回改点「{2}」时我留了张纸条。今天终于吃到{0}介绍的「{1}」了。|I kept the note when I had “{2}” instead. Today I finally tried the “{1}” suggested by {0}.
1.detour|井下堵了就绕道，吃饭也一样。|A blocked tunnel just means a detour.
2.detour|铅笔没带，借根烧过的木签写吧。|A charred stick will do for a pencil.
3.detour|原条目保留。另存一行。|Original entry retained. New line saved.
14.detour|回去可得告诉他，这里还有别的好吃的。|I must tell him what else is good here.
1.retry|绕了一圈，还是找到了。|Took the long way, but I found it.
2.retry|这下两道菜都能画上去了。|Now I can draw both dishes.
3.retry|待办清零。|No tasks pending.
14.retry|幸好我没把纸条拿去垫桌脚。|Good thing I kept that note.
*.invite|我把你的店画在地图上了|I put your diner on the map
*.sample|循着纸条来的|Following the note|我来试菜了|Here for a taste
*.echo|纸条绕回来了|The note came back|两个人的老样子|Our usual
*.bid|我也能供这批货|Another supplier|货比两家|Compare our wares
*.won|上次你买的货，我又带来了|I brought more of what you bought
*.pass|上回没卖出去的那筐货|The basket you passed on
*.inviteFact|我很喜欢你做的「{0}」，就把你家在地图上圈出来，寄给了{1}。背面我还写了菜名，省得到了店里不知道点什么。|I liked your “{0}” so much that I circled your diner on a map and sent it to {1}. I wrote the name of the dish on the back so they'd know what to order.|老板，你的「{0}」值得多一个人尝尝。我给{1}画了张来你店里的路线图，还在终点画了只碗。|Someone else ought to try your “{0}”. I drew {1} a map to your diner, with a little bowl at the end of the road.
*.sampleFact|{0}给我画了张来你店里的地图，特地写上「{1}」。我今天照着点了，果然值得跑这一趟。|{0} sent me a map to your diner with “{1}” written on it. I tried it today. Well worth the trip!|我今天吃到「{1}」了。多亏{0}在地图上写了菜名，要不我还不知道你家有这么好吃的东西。|I tried “{1}” today. If {0} hadn't put the name on that map to your diner, I'd have missed a wonderful meal.
*.echoFact|我给{0}推荐的「{1}」，听说已经来尝过了。我今天又点了一份，还是觉得这道菜推荐得值。|I hear {0} tried the “{1}” I recommended. I ordered it again today. I'd happily recommend it all over again.|今天又吃了「{1}」。上回我把它写在地图上寄给{0}，没想到真有人照着点。谢谢你，给我们添了个能聊的话题。|Over another plate of “{1}” today, I heard {0} actually tried it after I put it on that map. Thanks for giving us something to talk about.
*.bidFact|听说你在{0}那儿收了好几趟{1}。今天先看看我车头这一筐，价签就在绳结上。|You bought {1} from {0} on several trips. Check the price tag on my first basket.|{0}能带来的{1}，我也有。放头一格了，你比比看。|I carry {1} too, just like {0}. Compare the first slot.
*.wonFact|上回我把{0}挪到车头，你收了。今天装车，我又把它摆在最前头。|You bought {0} when I put it up front last time. It is back in front today.
*.passFact|那趟特地带来的{0}没卖给你。这次我把头一个货位让出来了。|You passed on my {0}. The first slot is free again.
1.invite|矿灯照不远，路口我都标了。|I marked every turn beyond my lamp.
2.invite|我拿蓝铅笔画了条近路。|I drew a shortcut in blue.
3.invite|坐标抄了两份，防水。|Two waterproof copies of the coordinates.
14.invite|怕字太小，我特地描粗了。|I traced the letters twice.
1.sample|照着图走，连饭点都赶上了。|The map got me here in time for lunch.
2.sample|我在地图上添了一颗星。|I added a star to the map.
3.sample|路线验证完毕。推荐保留。|Route verified. Worth keeping.
14.sample|顺着折痕走，倒真找着了。|I followed the crease all the way here.
1.echo|两顶帽子碰头，先说的都是饭。|Two hats meet and all we talk about is lunch.
2.echo|我画的那条小路，有人走过啦。|Someone used my little shortcut!
3.echo|交叉验证通过。|Cross-check complete.
14.echo|一张纸，倒把两顿饭串起来了。|One scrap of paper tied two meals together.
*.shift|货车换了个装法|Repacking the cart|头一件换了|A change up front|这趟先给你看这个|See this one first
5.seaThanks|她小时候，我常给她讲海的故事。如今倒是她把海捎给我了。谢谢你给她做了这道菜。|I used to tell her stories about the sea when she was little. Now she's sent a little bit of it back to me. Thank you for making that meal for her.
17.routeSend|我把图交给飞行员了。从天上看，一只碗可比一行小字好认。|I gave the pilot a copy. A bowl is easier to spot from the air than a name in tiny letters.
8.routeEnd|下次有飞行员问我哪儿能吃上热饭，我就指给他们看这只碗。|Next time a pilot asks where to get a hot meal, I'll point to that bowl.
3.draftEnd|不过，她会把信读好多遍。我先用铅笔记下，改天再来吃一次。两次都好吃，才值得用墨水写。|She reads each letter over and over. I've penciled it in for now. I'll try it again another day. Two good meals earn a line in ink.
3.inkEnd|这回我用墨水把菜名写进信里了。字写得很大，她不用找眼镜。|I wrote the name in ink this time, in letters big enough for her to read without her glasses.
14.tableEnd|他总惦记我吃没吃好。我也惦记他，回信里画了只小油壶，提醒他天冷了要记得擦油。|He's always checking that I've eaten. I drew a little oil can in my reply to remind him to oil his joints in the cold. Somebody ought to look after him, too.
3.oilEnd|今天我又点了这道菜，等上菜时把那只油壶描了四十遍。谢谢你，让我们又多了一件可以写进信里的事。|I ordered it again today and traced that oil can forty times while I waited. Thank you for giving us something new to write about.
14.supperEnd|下回我想先尝一份，看看合不合孩子们的口味。|Next time I'll try a serving myself and see if the children would like it.
14.portionsEnd|我原想给最小的算半份。自己吃完才知道，这么好吃，他准得要一整份。|I thought the youngest might manage with half a serving. Having tasted it, I'm sure he'll want a whole one.
1.knocksEnd|我跟工友约好了，来得及吃，就敲三下饭盒叫他们过来。|I told the crew to listen for three taps on my lunch tin. That's our signal there's time to eat here.
1.shiftBellEnd|我敲了三下饭盒，给他们报信。巷口也响了三声。老板，他们听见啦！|I tapped my lunch tin three times to give them the all clear. Three taps came back from the alley. They heard me!
2.sketchEnd|右边留给「{1}」。下回来尝过，我就知道该用什么颜色了。|I'm saving the right side for “{1}”. Once I taste it, I'll know what colors to use.
2.coastEnd|两只碗的边沿连起来，正好是一条海岸线。谢谢你让我有一片海可以送给他。|The rims of the bowls made a coastline. Thanks for giving me a little sea to send him.
1.again_shiftBellEnd|这回巷口先敲了三声，问我能不能来。我赶紧在桌板上敲了三下，叫他们过来。|This time the three taps came from the alley first. I tapped back on the table to tell them to come on over.
2.again_coastEnd|两张纸拼在一起，你家的碗又把海岸线往前送了一截。|I put the two cards together. Your bowls have added another stretch of coast.
3.again_draftEnd|照老规矩，先用铅笔。改天再吃一次，才决定要不要写进信里。|Pencil first, as always. One more taste before I decide whether to put it in my letter.
3.again_inkEnd|右边给她留着。上次她画了一只油壶，我想看看这次她会画什么。|I left the right side for her. Last time she drew an oil can. I wonder what she'll draw next.
14.again_tableEnd|我把碗沿描下来寄回去。圆圈刚好碰着他的字，就当我俩同桌吃了顿饭。|I traced the rim and sent it back. The circle just touches his writing. Almost like sharing a table.
3.again_oilEnd|我的碗小了半寸。下次写信，我得问问她用的是哪只碗。|Mine was half an inch smaller. I must ask her which bowl she used.
14.again_supperEnd|下回我先点一份尝尝，再把五个人的饭钱记在旁边。|I'll try one serving next time and write down what five would cost.
14.again_portionsEnd|我还没摸到算盘，最小的孩子就算完了。他可真怕我少算他那一份。|The youngest had the answer before I reached for my abacus. He wanted to make sure I counted his bowl.
*.slowFact|老板，我点的「{0}」今天又等了好久。连着两回都这样，能帮忙看看厨房是不是忙不过来吗？|I had a long wait for “{0}” today. That's two slow meals in a row. Could you check how things are going in the kitchen?|这两回来吃饭，上菜都慢了些。今天等的是「{0}」。要是能快一点就好了。|My last two meals took a while to arrive. Today it was “{0}”. I'd be grateful if you could speed things up a little.
*.smoothFact|上回来吃饭等得有点久，今天点的「{0}」倒是很快就来了。替我谢谢厨房！|Last time I ate here I had quite a wait. Today my “{0}” came right out. Please thank the kitchen for me!|上回等饭等得心急，今天吃「{0}」赶上了好时候。上菜快多了。|I was getting restless waiting for my last meal. Today you got “{0}” to me much faster.
*.restFact|老板，最近两顿都没吃好。今天这份「{0}」也不太对劲，劳烦你帮我看看。|Something was off with my last two meals. Today's “{0}” didn't sit well with me either. Could you look into it?
*.recoverFact|上次那份「{0}」不太合我胃口，今天又试了一次，没想到这么好吃。谢谢你让我改了主意。|I didn't care for “{0}” the last time I tried it. I gave it another chance today and loved it. I'm glad I came back!
*.tryFact|上回吃的是「{0}」，今天换成了「{1}」。这道也好吃，想跟你说一声，菜单上请给它留个位置。|Last time I had “{0}”. Today I tried “{1}” and loved it. I hope you'll keep it on the menu.|刚吃完「{1}」，忍不住来夸一句。上次点了「{0}」，这回换一道真是换对了。|I've just finished “{1}” and wanted to send my compliments. I had “{0}” last time. I'm glad I tried something different today.
*.stockEnd|这趟我特意把它放在货单第一格。要是还缺，来我车上看看。|I put it first on my list this trip. Come by the cart if you need more.
*.shareRobot|我要把菜名写给披肩奶奶，让她也尝尝。|I'm putting the name in my letter to Granny so she can try it too.
*.shareGranny|我这就写信告诉白机器人，叫他也来尝尝。|I'll write to the white robot and tell him to try it too.
*.fromRobot|白机器人在信里推荐了你家这道菜。字写得那么小，我拿放大镜才看清。|The white robot recommended this dish in his letter. I needed a magnifying glass to read his tiny writing.
*.fromGranny|披肩奶奶在信里推荐了你家这道菜，我今天特地来试试。|Granny recommended this dish in her letter, so I came in today to try it.
`.trim().split(/\r?\n/).map(row => {
    const [key,...pairs] = row.split('|');
    return [key,pairs.filter((_,i)=>i%2===Number(enLife))];
  }));
  g.RIFT_TALK_DINER = { DINER, ANY, MADE, LISTS, PAIRS };
})(typeof window !== 'undefined' ? window : globalThis);
