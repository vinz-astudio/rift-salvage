// What each of the people says about their own life. One line each: Chinese | English.
// The number is the person's picture in people.png (16 and 17: travelers.webp). talk.js reads this file.
(function (g) {
  const P = {};
  // The old miner
  P[1] = `
这盏头灯跟了我三十年，灯泡换过九次，脑袋还是原装的。 | Thirty years with this headlamp. Nine new bulbs, one original head.
地下最值钱的不是矿，是有人记得你还没上来。 | The most precious thing underground isn't ore. It's somebody who remembers you're still down there.
我一进亮堂的地方就想打喷嚏，太阳欠我一个道歉。 | Bright places make me sneeze. The sun owes me an apology.
昨天挖到一把勺子，比挖到金子还高兴。金子又不能喝汤。 | Dug up a spoon yesterday. Better than gold. You can't eat soup with gold.
别敲我的帽子，里面藏着午睡用的枕头。 | Don't knock on my helmet. That's where I keep my nap pillow.
胡子里找到半块饼干，不确定是哪一年的。 | Found half a biscuit in my beard. Not sure which year it's from.
我们矿上有个规矩：谁哼歌跑调，谁请大家吃饭。所以我一直穷。 | Mine rules: whoever hums off-key buys lunch. That's why I'm broke.
石头也有脾气。你骂它，它就掉你脚上。 | Rocks have tempers. Swear at one and it lands on your foot.
老伴说我打呼像塌方，我说塌方可没我准时。 | The wife says I snore like a cave-in. I say cave-ins aren't this punctual.
我能闻出十二种泥土，就是闻不出自己袜子的问题。 | I can tell twelve kinds of dirt by smell. Somehow never noticed my own socks.
徒弟问我怕不怕黑。怕啊，不然带灯干嘛。 | My apprentice asked if I'm afraid of the dark. Of course I am. Why do you think I carry a lamp?
挖了一辈子洞，最后发现最难填的是肚子。 | Dug holes all my life. Turns out the hardest one to fill is my stomach.
昨晚梦见自己是一颗土豆，睡得可踏实了。 | Dreamed I was a potato last night. Best sleep in years.
有人捡贝壳，我捡螺丝，都是海边长大的错觉。 | Some folks collect seashells. I collect screws. Same feeling, less sand.
别看我驼背，站直了我比你高，就是懒得站直。 | I'm taller than you if I stand up straight. I just can't be bothered.
矿车比人好相处，它只在下坡的时候发脾气。 | Mine carts are easier than people. They only lose their temper downhill.
今天走路咔咔响，不知道是靴子还是膝盖。 | Something's clicking when I walk. Boots or knees, I'm not asking.
我那把铁镐有名字，叫“讲道理”。 | My pickaxe has a name. I call it Reason. I use Reason on everything.
年轻的时候想挖到地球另一边，现在能挖到床边就行。 | When I was young I wanted to dig to the other side of the world. Now I'd settle for the edge of the bed.
告诉你个秘密：安全帽可以煮面。洗过的那种。 | A secret: you can cook noodles in a hard hat. Wash it first.
今天是我第三次退休的第二天。 | This is day two of my third retirement.
有一回停电三天，我们靠讲笑话取暖，冻得不轻。 | Once the power was out for three days and we kept warm by telling jokes. We nearly froze.
`;
  // The girl with pink hair, a traveller
  P[2] = `
斗篷是为了帅，背包才是为了活。 | The cape is for looks. The backpack is for staying alive.
我迷路的次数，比大多数人出门的次数还多。 | I've been lost more times than most people have been out.
头发是天生的，不信你去问我那只粉色的猫。 | The hair is natural. Ask my cat. She's pink too.
往左走三天是沙丘，往右走三天，也是沙丘，不过好看一点。 | Three days left, sand dunes. Three days right, also sand dunes, but prettier.
昨晚睡在一辆公交车里，早上醒来差点投币。 | Slept in an old bus last night. Woke up and almost paid the fare.
旅行第一条：看到厕所就去，别问自己想不想。 | First rule of travel: when you see a toilet, use it. Don't ask yourself if you need to.
我的地图被风吹走了，所以现在是风在旅行，我在找它。 | The wind took my map. So now the wind is travelling and I'm looking for it.
这双靴子走过四座城，三座已经没有名字了。 | These boots have been through four cities. Three of them don't have names anymore.
有人问我在找什么。我说找到了再告诉你。 | People ask what I'm looking for. I'll tell them when I find it.
每到一个地方我就偷偷跟一棵树握手。 | Everywhere I go, I secretly shake hands with one tree.
背包里有一半是没用的东西，另一半是舍不得丢的没用的东西。 | Half my bag is useless stuff. The other half is useless stuff I love.
我会用七种语言说“请问哪里可以洗澡”。 | I can say “where can I take a bath” in seven languages.
蚊子从来不咬我，我有点受伤。 | Mosquitoes never bite me. I'm a little hurt.
上次搭便车，司机是一只鸵鸟。严格来说我是搭便鸟。 | Last time I hitched a ride, the driver was an ostrich. Technically, the driver was the ride.
今天脚跟脚尖吵架了，走路一直歪。 | My heels and toes aren't on speaking terms today. I keep drifting left.
下雨天我就站着不动，假装自己是一朵花。 | When it rains I stand still and pretend to be a flower.
我给每个水泡都取了名字。这个叫阿德。 | I name all my blisters. This one's Arthur.
听说远方还有远方，想想都累，想想都开心。 | They say beyond far away there's more far away. Makes me tired. Makes me happy.
我写明信片给自己，寄到下一站，收到的时候总是很惊喜。 | I send postcards to myself at the next stop. I'm always so pleased to hear from me.
别羡慕我自由，我连床都没有。好吧，还是可以羡慕一点。 | Don't envy my freedom, I don't even own a bed. All right, envy it a little.
这条绷带不是受伤，是用来记今天要买盐。 | This bandage isn't an injury. It's to remind me to buy salt.
刚才有朵云长得像我姑妈，我对它挥了手。 | A cloud just looked exactly like my aunt. I waved.
`;
  // The white robot with one blue eye
  P[3] = `
你好。这是我今天第四十一次你好，质量没有下降。 | Hello. This is my forty-first hello today. Quality has not declined.
我没有胃，但我有排队的爱好。 | I have no stomach. I do have a hobby: queueing.
正在学习幽默。进度百分之三。哈。 | Learning humour. Progress: three percent. Ha.
有人说我面无表情。纠正：我只有一个表情，而且很贵。 | People say I have no expression. Correction: I have one expression, and it was expensive.
我的左膝在下雨前会响。我已将它登记为气象站。 | My left knee squeaks before rain. I have registered it as a weather station.
昨晚我数羊入睡，数到四十亿，天亮了。 | I counted sheep to fall asleep. At four billion, it was morning.
人类说“马上到”，平均误差是三十七分钟。 | When humans say “almost there”, the average error is thirty-seven minutes.
我喜欢你的鞋。我对每个人都这么说。但我是真心的。 | I like your shoes. I say that to everyone. I mean it every time.
警告：发现可爱的狗。解除警告：它走了。解除快乐。 | Alert: cute dog detected. Alert cancelled: it left. Happiness cancelled.
我曾经是一台吸尘器的上司。那段时间很有压力。 | I once managed a vacuum cleaner. It was a stressful time.
我不会做梦，但待机时偶尔看见一片草地。 | I don't dream. But in standby I sometimes see a meadow.
请不要对我说“你真像人”。我花了很多年才像我自己。 | Please don't tell me I'm almost human. It took me years to be like myself.
我的保修期在九十三年前结束。每一天都是赚的。 | My warranty ended ninety-three years ago. Every day since is a bonus.
我在背诵天气预报。九十三年前的。听起来很美。 | I recite weather forecasts. From ninety-three years ago. They sound lovely.
情绪模块没有安装。可是看到夕阳时，风扇会转快一点。 | No emotion module installed. Yet my fan spins faster at sunset.
我把自己的说明书弄丢了，现在每天都有新发现。 | I lost my own manual. Now every day is full of discoveries.
有个孩子在我背后贴了一颗星星。我没有撕。防水处理已完成。 | A child put a star sticker on my back. I kept it. Waterproofing complete.
计算结果：今天适合散步。计算依据：我想散步。 | Result: today is good for a walk. Basis: I want to go for a walk.
我试过吹口哨，结果附近的门全开了。 | I tried whistling once. Every door in the area opened.
据统计，叹气之后吃东西，会比较香。样本数：一。 | Statistically, food tastes better after a sigh. Sample size: one.
系统提示：你看起来需要休息。这不是系统提示，是我说的。 | System notice: you look like you need rest. That wasn't the system. That was me.
如果我卡住了，请拍我左肩，不要拍右肩，右肩会唱歌。 | If I freeze, tap my left shoulder. Not the right. The right one sings.
`;
  // The purple hood, a lover of dark food
  P[4] = `
嘘，我在跟影子商量晚饭。它想吃清淡的，我不同意。 | Shh. I'm discussing dinner with my shadow. It wants something light. I disagree.
烧焦的地方才有故事，白白嫩嫩的那种，没经历过什么。 | The burnt bits have stories. The pale parts have never been through anything.
这枚勺子胸针不是装饰，是荣誉。 | This spoon brooch isn't jewellery. It's a medal.
别怕我的兜帽，里面只是没洗的头。 | Don't be scared of the hood. It's only hiding unwashed hair.
味道分五种：甜、咸、酸、苦、后悔。我最爱第五种。 | There are five tastes: sweet, salty, sour, bitter and regret. I live for the fifth.
昨晚的汤对我眨了眼。我也眨回去了，这是礼貌。 | Last night's soup winked at me. I winked back. One has manners.
我奶奶说，锅底刮三下，能听见远方的消息。 | Grandmother said if you scrape the pot three times, you'll hear news from far away.
普通人看保质期，我看的是缘分。 | Ordinary people check the date on the tin. I check for destiny.
我不邪恶，我只是口味重。 | I'm not evil. I just like strong flavours.
有一种蘑菇，吃了会想起没发生过的事。我记得你欠我钱。 | There's a mushroom that makes you remember things that never happened. By the way, you owe me money.
月亮是最大的一颗蛋，只是没人够得着。 | The moon is simply the biggest egg. Nobody's been able to reach it.
如果食物会冒泡，说明它有话要说。 | If the food is bubbling, it has something to say.
我们聚会从不点蜡烛，因为总有人的菜自己会发光。 | We never light candles at our gatherings. Somebody's dish always glows.
今天运势：宜沉思，忌沙拉。 | Today's fortune: good for brooding, bad for salad.
我睡觉不关灯，因为我本人就是黑夜。好吧，其实是怕黑。 | I sleep with the light on, for I am the night. Fine. I'm afraid of the dark.
医生说我的胃是奇迹，然后请我不要再去了。 | The doctor called my stomach a miracle, then asked me never to come back.
我有一本食谱，第一页写着“对不起”。 | I own a cookbook. The first page just says “Sorry”.
听，乌鸦在叫。它在说：今天的面有点坨。 | Listen, a crow. It says: the noodles are a bit soggy today.
紫色是高贵的颜色，也是最耐脏的颜色。 | Purple is the colour of nobility. It also hides stains.
我曾用一锅汤让全村安静了整整一天。 | I once silenced an entire village for a whole day. With one pot of soup.
深渊凝视着我，我递给它一张菜单。 | The abyss gazed into me, so I handed it a menu.
别问里面放了什么。问了，就得一起吃。 | Don't ask what's in it. If you ask, you have to share it.
`;
  // The old hiker with the straw hat
  P[5] = `
走路要像煮粥，急不得，也停不得。 | Walking is like making porridge. Never rush it, never leave it.
这顶草帽救过我三次，两次是太阳，一次是山羊。 | This hat saved me three times. Twice from the sun, once from a goat.
年纪大了，上坡用腿，下坡用祷告。 | At my age, I go uphill with my legs and downhill with my prayers.
包里的毯子比我还老，脾气也比我好。 | The blanket in my pack is older than me, and better tempered.
我见过没有人的城市，路灯还亮着，像在等谁回家。 | I've seen a city with nobody in it. The street lamps were still on, as if waiting up for someone.
小伙子问我捷径在哪。我说捷径就是早点出发。 | A young man asked me for a shortcut. I told him: leave earlier.
每条路我都走两遍，第二遍是回去找眼镜。 | I walk every road twice. The second time I'm looking for my glasses.
从前这一带是一片湖，鱼比人多。现在两样都少。 | This all used to be a lake. More fish than people. Now there's not much of either.
我膝盖里住着一个天气预报员，很敬业。 | There's a weather forecaster living in my knee. Very dedicated.
你看那座山，我年轻时爬上去过。它年轻时也比较矮。 | See that mountain? I climbed it when I was young. It was shorter then, too.
人这一辈子，鞋子要买好的，因为不是在床上，就是在鞋上。 | Buy good shoes and a good bed. If you're not in one, you're in the other.
有一年冬天太冷了，我的话说出口就冻住，春天才听见。 | One winter was so cold my words froze as I spoke. I heard them in spring.
我跟一只乌龟赛跑过。友谊第一，它第一。 | I once raced a tortoise. Friendship came first. So did the tortoise.
@dusk,night 天上有颗星星，每到一个地方都跟着我。可能它也没别的地方去。 | There's a star that follows me everywhere. Maybe it has nowhere else to be.
孙子教我用全息电话，我对着烤箱讲了半小时。 | My grandson taught me to use a holo-phone. I talked to the oven for half an hour.
你别看我走得慢，我出发得早，早了四十年。 | I may be slow, but I had a head start. Forty years of it.
胡子留长了有个好处，吃完饭还能再吃一顿。 | The good thing about a long beard: after dinner there's still a second dinner.
水要小口喝，坏消息也是。 | Sip your water slowly. Same goes for bad news.
今天风从东边来，东边有人在烤饼。 | Wind's from the east today. Somebody over there is baking flatbread.
迷路的时候别慌，先坐下来吃点东西。路不会跑。 | When you're lost, don't panic. Sit down and eat something. The road isn't going anywhere.
我那根拐杖退休了，现在是番茄的支架。 | My walking stick has retired. It's holding up a tomato plant now.
有人写日记，我写石头。走一天，捡一颗。口袋破了三次。 | Some people keep a diary. I keep stones, one for every day. I've worn out three pockets.
`;
  // The child in the yellow raincoat and gas mask
  P[6] = `
呼……呼……不是我在生气，是面具的声音。 | Hhh... hhh... I'm not angry. It's the mask.
雨衣不是为了雨，是为了口袋。你猜里面有几只虫？ | The raincoat isn't for rain. It's for the pockets. Guess how many bugs are in there?
我今年七岁半。那个半很重要。 | I'm seven and a half. The half is important.
我踩过这条街上所有的水坑，只差那一个，它太深了。 | I've jumped in every puddle on this street. Except that one. It's too deep.
大人都说“以前”。以前到底在哪里？ | Grown-ups always talk about “before”. Where is before?
我跟蜗牛说好了，明天在同一个地方见。它可能会迟到。 | The snail and I agreed to meet here tomorrow. It might be late.
面具里面有薄荷糖的味道，因为我藏了一颗。 | It smells of peppermint in here. I hid one inside the mask.
你有没有看过彩虹？我看过一次，在油桶里。 | Have you ever seen a rainbow? I saw one. In an oil drum.
我长大要当挖土机。不是开的人，是挖土机。 | When I grow up I want to be a digger. Not the driver. The digger.
嘘，我在玩躲猫猫，已经躲了两天了。 | Shh, I'm playing hide-and-seek. I've been hiding for two days.
我会倒着走，可是会撞到昨天的我。 | I can walk backwards, but I might bump into yesterday's me.
这块石头会发光，要闭上眼睛才看得到。 | This stone glows. You can only see it with your eyes closed.
那个机器人让我听它肚子里的声音，咕噜咕噜，它说是风扇。 | That robot let me listen to its tummy. It goes grrr. It says that's the fan.
我数到一百就会有好事发生。我只会数到六十。 | If I count to a hundred, something good will happen. I can only count to sixty.
蚂蚁搬家的时候，它们的家具在哪里？ | When ants move house, where's their furniture?
我不是矮，是地面太高了。 | I'm not short. The ground is too tall.
你闻得到我吗？我闻不到你，我戴着面具。 | Can you smell me? I can't smell you. I've got a mask on.
昨天我救了一只甲虫，今天它来跟我说谢谢，也可能是另一只。 | I saved a beetle yesterday. Today it came to say thank you. Or it was a different one.
妈妈说不可以跟陌生人说话。可是你一直在问我。 | Mum says don't talk to strangers. But you keep poking me.
我的靴子左脚会讲话，右脚比较害羞。 | My left boot talks. The right one is shy.
如果把云装进罐子，开罐的时候会不会下雨？ | If you put a cloud in a jar, does it rain when you open it?
我有一个秘密基地，在……差点说出来了。 | I have a secret base, it's in... hey, almost got me.
`;
  // The mechanic in dungarees
  P[7] = `
先关掉，再打开。机器是这样，人也差不多。 | Turn it off and on again. Works on machines. Works on most people.
我修过最难的东西是我妹的脾气，零件都没有。 | The hardest thing I ever repaired was my sister's temper. No spare parts.
多出来一颗螺丝，说明我优化了设计。 | One screw left over means I improved the design.
指甲缝里的机油是勋章，洗不掉的那种。 | The grease under my nails is a medal. The kind that doesn't wash off.
听声音我就知道，那台冰箱今天心情不好。 | I can tell by the sound: that fridge is in a mood today.
扳手借人是友谊，扳手还回来是奇迹。 | Lending a wrench is friendship. Getting it back is a miracle.
我昨天修好了一把椅子，它现在会自己走了，不知道算不算修好。 | I repaired a chair yesterday. Now it walks. Not sure that counts.
胶带能解决一切问题，除了胶带用完的问题。 | Tape solves everything, except running out of tape.
头巾是用来吸汗、吸油、绑水管，偶尔也绑头发。 | The headscarf is for sweat, oil and leaky pipes. Occasionally hair.
别人听歌，我听引擎。副歌部分特别带劲。 | Some people listen to songs. I listen to engines. The chorus is amazing.
那个说“随便修修”的客人，后来来了十一次。 | The customer who said “just a quick fix” has been back eleven times.
机器不会骗你，它只会在你最忙的时候冒烟。 | Machines never lie. They just start smoking when you're busiest.
我做了一台自动削皮机，现在土豆都怕我。 | I built an automatic peeler. Now potatoes fear me.
昨晚拆了收音机，早上装回去，变成了闹钟。算升级。 | Took the radio apart last night, put it back this morning, now it's an alarm clock. Call it an upgrade.
我爸教我三件事：右紧左松，先断电，别吹牛。 | Dad taught me three things: righty tighty, cut the power first, and don't brag.
这条街的路灯有一半是我修的，另一半是我弄坏的。 | I fixed half the lamps on this street. I broke the other half.
如果它动了，而它不该动，用胶带。如果它不动，而它该动，用油。 | If it moves and shouldn't, tape. If it doesn't move and should, oil.
有人送我花，我送他一个轴承，都是会转的浪漫。 | Someone gave me flowers. I gave them a ball bearing. Romance takes many forms.
我给每台修好的机器盖个被子，它们不冷，是我放心。 | I put a blanket over every machine I fix. They're not cold. It's for me.
不要踢它！……好吧，踢左边，左边管用。 | Don't kick it! ... Fine, kick the left side. The left side works.
我的工具箱比我重，可它从来不抱怨路远。 | My toolbox weighs more than I do, but it never complains about the walk.
最近在研究永动机，累得我一动也不想动。 | I've been working on perpetual motion. I'm too tired to move.
`;
  // The pilot
  P[8] = `
在天上看，所有的争吵都只有蚂蚁那么大。 | From up there, every argument is the size of an ant.
护目镜推上去是休息，拉下来是耍帅，没有第三种用途。 | Goggles up means resting. Goggles down means showing off. There is no third use.
我的降落分两种：漂亮的，和还能走路的。 | I make two kinds of landing: pretty ones, and ones you can walk away from.
云的味道？像没放盐的汤。 | What do clouds taste like? Soup without salt.
起飞靠引擎，着陆靠人品。 | Taking off takes an engine. Landing takes good karma.
我不怕高，我怕矮，矮的地方有树。 | I'm not afraid of heights. I'm afraid of low. Low has trees in it.
有只大雁跟我并排飞了一小时，最后它嫌我慢。 | A goose flew alongside me for an hour. In the end it got bored of my speed.
围脖上的毛是真的，不过是从沙发上来的。 | The fur on my collar is real. It's from a real sofa.
飞过七个日落，追着太阳跑，那天特别长。 | I once chased the sun through seven sunsets. That was a long day.
塔台早就没人了，我每次还是会说一声“请求降落”。 | There's been nobody in the tower for years. I still ask permission to land.
我的副驾驶是一棵仙人掌，话不多，靠得住，别拥抱。 | My co-pilot is a cactus. Quiet, reliable, not a hugger.
刚才那个响声不是我的飞机。我的飞机更响。 | That noise wasn't my plane. My plane is louder.
下次带你上天，前提是你会推。 | I'll take you flying some day. How are you at pushing?
地图上没画的地方，从天上看都在发光。 | The places nobody put on the map all glow when you see them from above.
纸飞机我也会折，而且那架从来没坠过。好吧，坠过。 | I make paper planes too, and those never crash. All right, they do.
我的帽子有点漏风，正好保持头脑清醒。 | My cap lets the wind in. Keeps a clear head.
走路真慢啊，你们平时都这样？ | Walking is so slow. Do you people do this every day?
迷航的时候，我就跟着饭香飞。 | When I lose my bearings, I just follow the smell of dinner.
天气好就飞，天气不好就吹牛。今天两样都行。 | Good weather, I fly. Bad weather, I brag about flying. Today I could do both.
雷雨云里有一座灯塔，我发誓。没人信，我就不说第二遍了。 | There's a lighthouse inside the thundercloud. I swear. Nobody believes me, so I won't say it twice.
引擎盖热的时候可以煎蛋，这叫航空餐。 | You can fry an egg on a hot engine. That's in-flight dining.
每次落地我都亲一下地面，今天的地面有点咸。 | I kiss the ground after every landing. Today's was a little salty.
`;
  // The weaver in the poncho
  P[9] = `
这件披风上的每个方块都是一个地方。脏的那块也是。 | Every square on this poncho is a place. So is the dirty one.
辫子是我妈编的，走多远都不许拆。 | My mother braided this. However far I go, it stays in.
织布和讲故事一样，线头藏好就行。 | Weaving is like telling stories. The trick is hiding the loose ends.
羊跟我说话的时候我假装听不懂，它们太爱抱怨了。 | When the sheep talk to me I pretend not to understand. They complain so much.
这帽子遮阳、挡雨、装水果，还能请人吃闭门羹。 | This hat keeps off sun and rain, carries fruit, and says “not now” when I tilt it.
在我老家，沉默也算一种打招呼。 | Where I'm from, silence counts as a greeting.
橙色是晒干的橘皮染的，紫色不能告诉你。 | The orange is from dried peel. I can't tell you about the purple.
有人出高价买我的披风，我说那我穿什么？ | Someone offered me a fortune for this poncho. I asked: and what would I wear?
风最懂布料，它每一块都要翻开看看。 | The wind knows fabric best. It has to look under every piece.
夜里太冷，我就把两个故事叠在一起盖。 | On cold nights I fold two stories together and sleep under them.
我的骆驼不肯过桥，它说它是陆地动物。 | My camel refuses to cross bridges. It says it's a land animal.
昨天有个小孩数我的格子，数到睡着了。 | A kid tried to count my squares yesterday and fell asleep halfway.
我会弹一首曲子，只有一首，所以弹得特别好。 | I can play one tune. Just the one. So I play it really well.
不要急着赶路，路又不会凉。 | Don't rush the road. It won't go cold.
仙人掌开花那晚，整个沙漠都没睡。 | The night the cactus bloomed, nobody in the whole desert slept.
线断了就打个结，过几年那个结就变成花纹了。 | When the thread snaps, tie a knot. A few years later the knot is part of the pattern.
我爷爷说，好帽子会自己找到主人。我这顶是从树上掉下来的。 | Grandfather said a good hat finds its owner. Mine fell out of a tree.
别踩我的影子，它今天刚洗。 | Mind my shadow. I just washed it.
我收集不同地方的土，做成颜料，也不小心做成过汤。 | I collect soil from everywhere to make dye. Once, by accident, soup.
@dusk 太阳落山的时候别说话，它在收线。 | Don't talk while the sun goes down. It's winding in its thread.
今天的天空是三号蓝，很难染的。 | Today's sky is number three blue. Very hard to dye.
流浪的人不带钥匙，所以永远不怕忘记带钥匙。 | Wanderers carry no keys. So we never forget them.
`;
  // The merchant with the turban
  P[10] = `
朋友！第一次见面算你八折，第二次见面就要收回来了。 | My friend! First meeting, twenty percent off. Second meeting, I take it back.
生意不做没关系，笑一个，笑是免费的，暂时。 | No business today? No problem. Smile. Smiles are free, for now.
这头巾展开有九米，里面还裹着昨天的收据。 | This turban is nine metres long. Yesterday's receipts are in there somewhere.
我卖过沙子给沙漠里的人。精选沙子。 | I once sold sand to people in the desert. Premium sand.
货比三家没错，不过三家都是我开的。 | By all means compare three shops. All three are mine.
骆驼吃草，商人吃亏，但我们都能走很远。 | Camels live on thorns, merchants live on losses. Both of us go far.
我奶奶讲价，能让卖家倒贴一头羊。 | When my grandmother haggled, the seller ended up giving her a goat.
这不是普通的石头，这是有潜力的石头。 | This is no ordinary stone. This is a stone with potential.
诚实是最好的策略，我把它标价最高。 | Honesty is the best policy. I sell it at the highest price.
昨天有人用一首诗跟我换了一袋米。诗不错，米也不错。 | Yesterday someone traded me a poem for a bag of rice. Good poem. Good rice.
笑眯眯不是因为赚了，是因为阳光刺眼。好吧，也赚了。 | I'm not smiling because I made money. The sun's in my eyes. All right, I also made money.
商队里最重要的不是货，是会讲故事的人。没有故事，夜里太长。 | The most important thing in a caravan isn't the goods, it's the storyteller. The nights are long without one.
我的秤很准，只是有点乐观。 | My scales are accurate. Just a little optimistic.
你看我像缺钱的人吗？像？那借我一点。 | Do I look like I need money? I do? Then lend me some.
这把茶壶会漏，所以我把它当浇花壶卖，价钱翻倍。 | This teapot leaks. So I sell it as a watering can, for twice the price.
价格可以谈，肚子不能等。 | Prices can wait. Stomachs cannot.
丝路没了，盐路没了，还好有饭路。我走的就是饭路。 | The silk road is gone, the salt road is gone, but there's still the dinner road. That's the one I'm on.
我记得每个客人的名字，不记得的都叫“朋友”。你好，朋友。 | I remember every customer's name. The ones I forget, I call “my friend”. Hello, my friend.
买一送一！送的那个是我的祝福。 | Buy one, get one free! The free one is my blessing.
有人问我后悔过吗。后悔啊，那条地毯应该多要两只鸡。 | Any regrets? Yes. I should have asked two more chickens for that carpet.
风沙大的日子最好做生意，谁都看不清标签。 | Sandstorms are the best days for business. Nobody can read the labels.
今天不谈钱，谈感情。感情也打八折。 | No talk of money today, only friendship. Friendship is also twenty percent off.
`;
  // The yellow delivery robot
  P[11] = `
包裹到了！不是你的。只是跟你分享喜悦。 | Parcel delivered! Not to you. I just wanted to share the joy.
今日里程：二十七公里。今日被狗追：四公里。 | Today's distance: twenty-seven kilometres. Chased by dogs: four.
“易碎”两个字我认得。那个箱子不认得。 | I can read “fragile”. The box couldn't.
请签收。没有东西，我只是喜欢看人签名。 | Please sign here. There's no parcel. I just like watching people sign.
我的天线能收到三个频道，两个是雨声。 | My antenna picks up three channels. Two of them are rain.
有人寄了一封信给“明天”，我每天送一次，每天都差一天。 | Somebody posted a letter to “Tomorrow”. I try every day. I'm always one day short.
快递员守则第一条：按门铃。第二条：没有门，先装门。 | Courier rule one: ring the bell. Rule two: if there's no door, install a door.
我不累。我只是走得比较有感情。 | I'm not tired. I'm just walking with feeling.
上个客户给我五颗星。我把它们挂在充电站。 | My last customer gave me five stars. I hung them up at my charging station.
哔。这是礼貌的哔。哔！这是超车的哔。 | Beep. That was a polite beep. BEEP! That one was for overtaking.
地址写“老地方”，我居然送到了，我自己也很意外。 | The address said “the usual place”. I got it there. I was as surprised as anyone.
有人寄了一块蛋糕，走了三个月。现在它是砖头，很好的砖头。 | Someone posted a cake. It took three months. It's a brick now. A very good brick.
我肚子上的箱子图案是商标，不是开关，请不要按。 | The box on my belly is a logo, not a button. Please stop pressing it.
迟到的包裹也是包裹，迟到的朋友也是朋友。 | A late parcel is still a parcel. A late friend is still a friend.
电量百分之十二。刚好够说完这句话，和走八公里。 | Battery at twelve percent. Exactly enough for this sentence and eight kilometres.
我送过最重的东西是一句“对不起”，客户手都在抖。 | The heaviest thing I ever delivered was an apology. The customer's hands were shaking.
本机器人不收小费，但是收机油。 | This robot does not accept tips. This robot accepts oil.
左转，左转，左转，左转。很好，我到家了。 | Left, left, left, left. Excellent, I'm home.
下坡的时候我会张开双手，请不要告诉总部。 | When I go downhill I spread my arms. Please don't tell headquarters.
总部已经三十年没回我消息了，一定很忙。 | Headquarters hasn't answered in thirty years. They must be very busy.
今天有一个收件人哭了，是好的那种。 | One of my customers cried today. The good kind.
正在重新规划路线……好了，决定绕过去闻一下饭香。 | Recalculating route... Done. Taking a detour past the smell of food.
`;
  // The girl with pigtails
  P[12] = `
我左边的辫子叫周一，右边的叫周末。 | My left pigtail is called Monday. The right one is Weekend.
你会倒立吗？我会一半。 | Can you do a handstand? I can do half of one.
长大以后我要开一家只卖甜点的医院。 | When I grow up I'm opening a hospital that only serves dessert.
我昨天掉了一颗牙，卖给了那个包头巾的叔叔，换了两颗糖。 | I lost a tooth yesterday. I sold it to the man with the turban for two sweets.
老师说一加一等于二，可是一滴水加一滴水还是一滴。 | Teacher says one plus one is two. But one raindrop plus one raindrop is one raindrop.
这双靴子是姐姐的，再等三年就合脚了。 | These boots are my sister's. They'll fit in three years.
我画了一幅画送给天空，它下雨把画弄湿了，可能是感动。 | I drew a picture for the sky. It rained on it. I think it was touched.
你知道恐龙为什么没了吗？因为它们不吃蔬菜。我奶奶说的。 | Do you know why there are no dinosaurs? They didn't eat their vegetables. Grandma said so.
我会吹泡泡，最大的那个飞走了，现在应该在很远的地方上班。 | I can blow bubbles. The biggest one flew away. It probably has a job somewhere by now.
跳格子跳到第七格会变聪明，我跳过六格。 | If you hop to square seven you get clever. I've reached six.
你看起来像会给小朋友糖的人。只是说说。 | You look like someone who gives sweets to children. Just saying.
@night 我跟月亮玩一二三木头人，它每次都赢。 | I play statues with the moon. It always wins.
这个蝴蝶结很厉害，绑上就跑得比较快。 | This ribbon is powerful. I run faster with it on.
我有两个朋友别人看不见，一个很有礼貌，一个会踢人。 | I have two friends nobody else can see. One is very polite. The other one kicks.
@day 奶奶打瞌睡的时候，我负责看着太阳，不让它跑太快。 | When Grandma naps, it's my job to watch the sun so it doesn't run too fast.
为什么洋葱要让人哭？它有什么难过的事吗？ | Why do onions make people cry? Did something sad happen to them?
我把种子藏在鼻子里过，长不出来，别试。 | I once hid a seed up my nose. It doesn't grow. Don't try it.
今天是我的生日！……的前两百天。 | Today is my birthday! ... minus two hundred days.
我发明了一个词：咕噜哒。意思是吃饱以后不想动。 | I invented a word: gluddle. It's when you're full and don't want to move.
我不挑食，我只是不吃绿色的、软的、还有圆的。 | I'm not picky. I just don't eat green things, soft things or round things.
如果我一直转圈圈，世界就会停下来等我。 | If I keep spinning, the world stops and waits for me.
刚刚那只鸟看了我一眼，它一定认识我。 | That bird just looked at me. It definitely knows me.
`;
  // The punk
  P[13] = `
这头发要立起来，得靠三样东西：胶水、意志、别下雨。 | Three things keep this hair up: glue, willpower and no rain.
我很凶的。你看，我都没说谢谢。……谢谢。 | I'm really tough. See, I didn't even say thank you. ... Thank you.
皮衣上的钉子是我自己敲的，敲到手指的比较多。 | I hammered in every stud on this jacket myself. Mostly I hammered my fingers.
我反对一切规则，除了排队，插队的人最烂。 | I'm against all rules. Except queueing. People who cut in line are the worst.
耳朵里嗡嗡响，那是青春的回声，医生说是耳鸣。 | There's a ringing in my ears. The echo of youth. The doctor calls it tinnitus.
世界末日的好处是，再也不用解释纹身了。 | The good thing about the end of the world: nobody asks about your tattoos.
骷髅头T恤？它叫小白，很温柔的。 | The skull on my shirt? His name's Snowy. He's very gentle.
我妈说我这样穿找不到工作。我说妈，工作都没了。 | Mum said I'd never get a job dressed like this. I said Mum, there are no jobs.
我写了一首歌叫《别碰我的汤》，全长四秒。 | I wrote a song called “Don't Touch My Soup”. It's four seconds long.
裤子上的洞是设计，袜子上的洞是事故。 | The holes in my trousers are fashion. The holes in my socks are an accident.
@night 昨晚有人投诉我太吵，今晚他来要了签名。 | Someone complained about the noise last night. Tonight he asked for an autograph.
吉他只剩两根弦，刚好，我只会两个和弦。 | My guitar has two strings left. Perfect. I know two chords.
别跟别人说你看到我在喂流浪猫。 | You didn't see me feeding that stray cat. Got it?
染发剂用的是藻类，所以我一紧张就有点海味。 | I dye it with algae. So when I'm nervous I smell like the sea.
真正的朋克从不早睡。昨晚九点半，已经很晚了。 | Real punks never go to bed early. Last night I stayed up till half past nine.
这条链子一头连着钱包，钱包里没有钱，很安全。 | This chain is attached to my wallet. The wallet's empty. Very secure.
嘿，走路抬头，地上没有答案，偶尔有零钱。 | Hey, chin up. There are no answers on the ground. Sometimes there's change.
打破旧世界！……哦，已经破了。那，修理旧世界！ | Smash the old world! ... Oh, it's already smashed. Then... repair the old world!
我怕的东西只有一样：蛾子。它们毫无规律。 | I'm only afraid of one thing. Moths. No sense of rhythm.
有个老奶奶说我发型好看，像她年轻时候种的葱。 | An old lady said she liked my hair. Said it reminded her of the spring onions she used to grow.
大声不是因为生气，是因为我刚刚才摘下耳塞。 | I'm not shouting because I'm angry. I just forgot to take my earplugs out.
今天状态不好，连拍门都拍在拍子上。 | I'm off today. I even knock on doors in time.
`;
  // Grandmother with the shawl
  P[14] = `
孩子，你瘦了。我第一次见你，但你肯定瘦了。 | You've lost weight, dear. We've never met, but you definitely have.
这披肩是我结婚那年织的，人没了，花还开着。 | I made this shawl the year I married. He's gone. The flowers are still in bloom.
汤要趁热喝，话要趁人在的时候说。 | Drink your soup while it's hot. Say things while people are here to hear them.
老花镜在头上，我找了一上午，最后还是猫告诉我的。 | My glasses were on my head all morning. In the end the cat told me.
年轻人走那么快做什么，前面也是地。 | Why do you young people walk so fast? It's just more ground up ahead.
我年轻的时候，一口锅养活过十一个人，还有一只不请自来的鹅。 | In my day I fed eleven people from one pot, and one goose nobody invited.
盐放多了加水，水放多了加盐，日子也是这么凑合过来的。 | Too salty, add water. Too thin, add salt. That's how I got through life as well.
那个戴骷髅的小伙子可有礼貌了，还帮我提过菜。 | That boy with the skulls is so polite. He carried my shopping once.
别嫌我唠叨，等没人唠叨你了，你会想听的。 | Don't mind my nagging. One day nobody will nag you, and you'll miss it.
我这腰啊，一弯下去就想在那里住下。 | My back, dear. Once I bend down I might as well move in down there.
毛线球滚走的时候别追，它累了会自己停。 | When the ball of wool rolls away, don't chase it. It'll stop when it's tired.
以前每到这个钟点，整条街都是炒菜的声音，像下雨一样。 | At this hour the whole street used to sizzle with cooking. It sounded like rain.
睡不着就想想明天早饭吃什么，比数羊管用。 | If you can't sleep, think about breakfast. Works better than sheep.
谁家的孩子把鞋子穿反了？哦，是我。 | Whose child has their shoes on the wrong feet? Oh. It's me.
我不服老，我只是服了这个楼梯。 | I haven't surrendered to age. Only to stairs.
剩饭不能倒，剩饭是明天的惊喜。 | Never throw out leftovers. Leftovers are tomorrow's surprise.
听说外头在找宝藏。宝藏不就是有人给你留一盏灯吗？ | They say everyone's out hunting treasure. Isn't treasure just somebody leaving a light on for you?
来，张嘴。哦，对不起，看错人了，你太像我孙子了。 | Here, open wide. Oh, sorry dear, you look just like my grandson.
我记性不好了，坏事先忘的，挺会挑。 | My memory's going, but it forgets the bad things first. Good taste.
下雨收衣服，天晴收脾气。 | Bring in the washing when it rains. Bring in your temper when it's sunny.
这世道坏过好几回了，每回都是先从开饭开始好起来的。 | The world's fallen apart a few times now. Every time, it started getting better at dinner.
手冷不冷？年轻人就是不戴手套。 | Are your hands cold? You young people never wear gloves.
`;
  // The astronaut
  P[15] = `
这里是地面。重复，这里是地面。只是想确认一下。 | This is the ground. I repeat, this is the ground. Just checking.
头盔里不能打喷嚏。相信我。 | Never sneeze inside a helmet. Trust me.
失重的时候，面条会自己来找你。我听说的。 | In zero gravity the noodles come to you. So I'm told.
这套衣服有十四个口袋，我只找到九个。 | This suit has fourteen pockets. I've found nine.
重力今天有点重，可能是昨晚吃多了。 | Gravity's heavy today. Or I ate too much last night.
从这里到月球，走路要九年，不算吃饭。 | It's a nine-year walk from here to the moon. Not counting meals.
我把氧气瓶换成了豆浆，续航反而更久了。 | I swapped the oxygen tank for soy milk. I actually last longer now.
休斯顿，我们有个问题：我饿了。 | Houston, we have a problem. I'm hungry.
星星不会眨眼，是空气在抖。但我不会告诉小孩。 | Stars don't twinkle, it's only the air shaking. I don't tell the children that.
太空很安静，安静到能听见自己在想吃的。应该是这样。 | Space is so quiet you can hear yourself craving things. I imagine.
有人问我上面有没有外星人。我反问：那下面呢？ | People ask me if there are aliens up there. I ask them: what about down here?
这只靴子左脚九公斤，右脚八公斤，所以我走路会绕圈。 | The left boot weighs nine kilos and the right one eight. That's why I walk in circles.
倒数是我的爱好：三、二、一……好了，什么也没发生，真好。 | Counting down is my hobby. Three, two, one... Nothing happened. Lovely.
在地图上，这里是一个点。在星图上，这个点也没有。可是饭还是很香。 | On a map, this place is a dot. On a star chart, not even that. The food still smells great.
面罩起雾了，我现在看你很有朦胧美。 | My visor's fogged up. You look very dreamy right now.
我每晚对着天空说晚安，礼貌问题。 | I say goodnight to the sky every evening. It's only polite.
按这个按钮会弹射。哦，已经坏了，我按过很多次。 | This button ejects me. Oh, it's broken. I've pressed it many times.
登山的说因为山在那里。我说因为天在那里，然后就没钱了。 | Climbers go because the mountain is there. I'd go because the sky is there. Then I ran out of money.
穿这一身去厕所，要提前四十分钟计划。 | Going to the toilet in this takes forty minutes of planning.
我捡到一块陨石，也可能是烤焦的土豆，两种都很珍贵。 | I found a meteorite. Or a burnt potato. Both are precious.
如果你看到流星，别许愿，先看它会不会掉在你家。 | If you see a falling star, don't wish. First check it isn't falling on your house.
任务日志：今天也没有离开地球。士气良好。 | Mission log: did not leave Earth again today. Morale is good.
`;
  // The plant keeper with the yellow scarf
  P[16] = `
背包里那棵苗叫小绿，它晕车，走慢点。 | The seedling in my bag is called Sprig. It gets motion sick. Slowly, please.
植物会听音乐，但是品味很差，只爱慢歌。 | Plants do listen to music. Terrible taste, though. Only slow songs.
我跟杂草谈过了，它们答应只长在左边。 | I spoke to the weeds. They've agreed to stay on the left.
土要摸，不能只看。人也一样，要聊，不能只看。 | You have to touch soil, not just look at it. People too. You have to talk to them.
围巾上那块泥是故意的，方便随时开工。 | The mud on my scarf is deliberate. I like to be ready.
有朵花只在有人经过的时候假装没在开。 | There's a flower that pretends it isn't blooming whenever somebody walks past.
我种下去的东西，一半长出来了，另一半在考虑。 | Half of what I plant comes up. The other half is thinking about it.
蚯蚓是地底下的面条厨师，一直在揉。 | Worms are the noodle chefs of the underground. Always kneading.
@dawn,day 晒太阳算工作，至少我的同事们都这么干。 | Sunbathing counts as work. All my colleagues do it.
昨天有只蜜蜂停在我鼻子上，我们都很尴尬。 | A bee landed on my nose yesterday. It was awkward for both of us.
下一场雨会是甜的，叶子说的，叶子有时候也骗人。 | The next rain will be sweet. The leaves told me. Leaves do lie sometimes.
耐心是最好的肥料，牛粪排第二。 | Patience is the best fertiliser. Dung comes second.
我给仙人掌织了件毛衣，过程很痛苦。 | I knitted a jumper for a cactus. It was a painful process.
有人在废车里种了一片向日葵，引擎盖开着，像在笑。 | Someone planted sunflowers in a wrecked car. With the bonnet up, it looks like it's laughing.
不要对番茄说谎，它会脸红，替你红。 | Never lie to a tomato. It blushes for you.
苔藓是最客气的植物，从来不挡路。 | Moss is the politest plant. Never in the way.
我口袋里总有种子，掏钱的时候常常付成南瓜籽。 | My pockets are full of seeds. I keep paying for things with pumpkin.
树不会走，所以特别会听。 | Trees can't walk away. That's why they're such good listeners.
这个季节该种豆子了，也该睡午觉了，我选两个都做。 | It's time to plant beans. It's also time for a nap. I choose both.
你要是心烦，去浇花。花不会问你怎么了。 | If something's bothering you, water some flowers. They won't ask what's wrong.
我认识一棵树，一百二十岁了，还在长个子。 | I know a tree that's a hundred and twenty. Still growing.
荒地不是死了，是睡着了，只是睡相不好看。 | The wasteland isn't dead, only asleep. It's just not pretty when it sleeps.
`;
  // The map robot with the red scarf
  P[17] = `
你在这里。我也在这里。真巧。 | You are here. I am also here. What a coincidence.
地图更新：这条街多了一只猫。已标注。猫又走了。已删除。 | Map update: one new cat on this street. Marked. The cat has left. Deleted.
距离下一个惊喜，大约四百步。 | Distance to the next surprise: about four hundred steps.
我把每一个水坑都标上了名字。这个叫小海。 | I name every puddle on the map. This one is called Little Sea.
指北针指北，我指吃饭的方向。 | A compass points north. I point to food.
纸质地图不会没电，但是会被羊吃掉。 | Paper maps never run out of battery. But goats eat them.
有人问我世界的尽头怎么走。我说先吃饱。 | Someone asked me the way to the end of the world. I told them to eat first.
比例尺是一比一万，所以我的烦恼只有一毫米。 | My scale is one to ten thousand. So my worries are one millimetre long.
本机已走过十一万公里，其中三万是走错的，风景比较好。 | I have walked a hundred and ten thousand kilometres. Thirty thousand of them were wrong turns. Better views.
这条红围巾是一位迷路的老太太送的，我带她回了家。 | An old lady who was lost gave me this scarf. I walked her home.
检测到前方有岔路。建议：都走走看。 | Fork in the road ahead. Recommendation: try both.
有些路画了三次还是会动，那是河。 | Some roads keep moving no matter how often I draw them. Those are rivers.
我的卷轴有四个：去过的，没去过的，不想去的，空白的。 | I carry four scrolls: been there, not been there, don't want to go there, and blank.
正在测量这条街的长度：刚好是一首歌。 | Measuring this street. It is exactly one song long.
提醒：你已经站在同一个地方很久了。没关系，我帮你标成“家”。 | Notice: you've been standing in one place a long time. That's fine. I'll mark it as “home”.
所有的地图都是旧的，因为画完的时候，世界又动了一下。 | Every map is out of date. By the time you finish it, the world has moved a little.
我在桥上等过一条船，等了六天，最后发现桥下是路。 | I once waited on a bridge for a boat. Six days. Then I noticed there was a road underneath.
警报：前方有非常香的区域，面积不断扩大。 | Alert: a delicious-smelling zone lies ahead. It is spreading.
那边的山我画矮了，它好像有点生气，今天起雾了。 | I drew that mountain too short. I think it's upset. It's foggy today.
如果走散了，请在原地等。这是我学过最难的一句话。 | If we get separated, please wait where you are. It's the hardest sentence I ever learned.
我的眼睛会发黄光，夜里常有飞蛾来问路。 | My eyes glow yellow. At night, moths come to ask for directions.
图例：叉是宝藏，圈是餐馆。我的地图上圈比较多。 | Legend: a cross is treasure, a circle is a diner. My maps have more circles.
`;
  g.RIFT_TALK_PEOPLE = P;
})(typeof window !== 'undefined' ? window : globalThis);
