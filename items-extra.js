var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// +210 Curated Wasteland & Fantasy-Mutant Items (Total 312 items when combined with data.js)
(function (global) {
  const ITEMS = global.RIFT_DATA.ITEMS;

  // Compact shape presets matching real item silhouettes
  const S = {
    dot: [[0,0]],
    h2:  [[0,0],[1,0]],
    v2:  [[0,0],[0,1]],
    h3:  [[0,0],[1,0],[2,0]],
    v3:  [[0,0],[0,1],[0,2]],
    h4:  [[0,0],[1,0],[2,0],[3,0]],
    box: [[0,0],[1,0],[0,1],[1,1]],
    L:   [[0,0],[0,1],[1,1]],
    J:   [[1,0],[1,1],[0,1]],
    T:   [[0,0],[1,0],[2,0],[1,1]],
    U:   [[0,0],[2,0],[0,1],[1,1],[2,1]],
    Z:   [[0,0],[1,0],[1,1],[2,1]],
    tri: [[0,0],[1,0],[0,1]],
    pan: [[0,0],[1,0],[0,1],[1,1],[2,1]],
    bigL:[[0,0],[0,1],[0,2],[1,2]]
  };

  function addBatch(cat, list) {
    for (const row of list) {
      const [id, name, ico, tier, shape, charLimit, minC, maxC, peak, poll, desc, extra] = row;
      ITEMS[id] = Object.assign({
        name, ico, cat, tier, shape, charLimit,
        edibleRange: [minC, maxC], ediblePeak: peak, pollution: poll, desc
      }, extra || {});
    }
  }

  // ---- +44 MEAT (Total 62) ----
  addBatch('meat', [
    ['m_rat_tail',    _t('烤焦鼠尾串'),     '🐀', 0, S.h3, 410, 200, 370, 285, 48, _t('细长鼠尾串，微焦带脆感。')],
    ['m_lizard_leg',  _t('双尾蜥腿'),       '🦎', 0, S.L,  480, 190, 410, 300, 36, _t('蜥蜴后腿，肉质偏柴。')],
    ['m_canned_beef', _t('生锈红烧罐头'),   '🥫', 0, [[0,0],[1,0]],540, 80,  460, 250, 26, _t('铁皮略鼓包的牛肉罐头。')],
    ['m_crow_breast', _t('黑羽鸦胸脯'),     '🐦', 0, [[0,0]], 430, 180, 380, 275, 34, _t('紧实略苦的飞禽胸肉。')],
    ['m_maggot_cake', _t('高蛋白虫饼'),     '🪱', 0, [[0,0],[1,0]],400, 160, 350, 260, 45, _t('末日庇护所常见压制虫饼。')],
    ['m_blood_sausage',_t('铁锈血肠'),      '🌭', 0, [[0,0],[1,0]], 470, 170, 410, 290, 40, _t('暗红色香肠，铁腥味重。')],
    ['m_bat_wing',    _t('洞窟蝙蝠翅'),     '🦇', 0, S.tri,390, 190, 340, 265, 52, _t('薄脆翅膜，烤过头就成炭。')],
    ['m_scorp_tail',  _t('毒蝎尾肉段'),     '🦂', 1, S.L,  510, 210, 430, 320, 44, _t('去毒腺后弹性十足的尾肉。')],
    ['m_spider_leg',  _t('巨蛛步足肉'),     '🕷️', 1, S.v3, 530, 200, 450, 325, 38, _t('蟹味蛛腿，壳脆肉白。')],
    ['m_hound_neck',  _t('猎犬颈肉'),       '🥩', 1, S.h2, 560, 170, 480, 315, 22, _t('肥瘦交错的颈肉，炖煮绝佳。')],
    ['m_pork_rind',   _t('辐射脆猪皮'),     '🥓', 1, S.h3, 490, 180, 420, 300, 24, _t('油炸后像云朵般膨松的猪皮。')],
    ['m_yak_tongue',  _t('荒原牦牛舌'),     '👅', 1, S.h2, 550, 150, 450, 295, 17, _t('厚切牛舌，弹牙多汁。')],
    ['m_ox_tripe',    _t('金属胃袋牛肚'),   '🥩', 1, S.box,600, 210, 520, 360, 25, _t('吞过螺丝的牛肚，极其耐煮。')],
    ['m_duck_gizzard',_t('铁砂鸭胗'),       '🍖', 1, S.dot,520, 190, 450, 310, 20, _t('紧实脆胗。')],
    ['m_goat_chop',   _t('角羊带骨排'),     '🍖', 1, S.L,  570, 160, 470, 310, 15, _t('羊排，奶膻香浓郁。')],
    ['m_deer_shank',  _t('奇异鹿腱子'),     '🍖', 1, S.v2, 590, 180, 490, 330, 18, _t('筋道鹿腱，越炖越香。')],
    ['m_frog_back',   _t('沼泽巨蛙背肉'),   '🐸', 1, S.h2, 480, 140, 400, 265, 28, _t('白嫩细腻的背肉。')],
    ['m_snake_steak', _t('沙蟒厚切段'),     '🐍', 1, [[0,0],[1,0]], 540, 190, 460, 320, 27, _t('白肉蛇段，刺少肉弹。')],
    ['m_boar_cheek',  _t('野猪腮帮肉'),     '🥩', 2, S.h2, 620, 160, 500, 320, 16, _t('全猪最嫩的二两颊肉。')],
    ['m_beast_heart', _t('异兽搏动心脏'),   '🫀', 2, S.box,640, 220, 520, 370, 32, _t('仍在微弱温热的兽心。')],
    ['m_mutant_rib',  _t('突变战斧牛排'),   '🥩', 2, S.bigL,680,180, 520, 340, 14, _t('霸气战斧排！焦香四溢。')],
    ['m_chimera_chop',_t('奇美拉双色肉'),   '🍖', 2, S.T,  630, 200, 490, 340, 30, _t('双色兽肉，红肉白肉交织。')],
    ['m_amber_ham',   _t('琥珀风干火腿'),   '🍖', 2, [[0,0],[0,1],[0,2],[1,2],[2,2]],  700, 100, 560, 300, 8,  _t('整腿切片，咸香回甘。')],
    ['m_frost_liver', _t('冰原鹅肝块'),     '🧈', 2, S.h2, 430, 90,  310, 195, 7,  _t('入口即化的肥美肝块，别烤过头。')],
    ['m_crystal_egg', _t('晶化鳄鱼蛋'),     '🥚', 2, S.v2, 560, 120, 450, 270, 19, _t('硬壳巨蛋。')],
    ['m_lamb_saddle', _t('旧世羊鞍排'),     '🍖', 2, S.box,610, 140, 470, 290, 9,  _t('冷链保存下来的嫩羊排。')],
    ['m_duck_confit', _t('油封变异鸭腿'),   '🍗', 2, S.L,  580, 130, 460, 285, 13, _t('油脂丰润的鸭腿。')],
    ['m_bison_hump',  _t('荒原野牛峰肉'),   '🥩', 2, S.box,660, 180, 540, 350, 15, _t('厚实多汁的肩峰肉。')],
    ['m_wagyu_tongue',_t('黑毛和牛厚舌'),   '👅', 3, S.h2, 610, 80,  460, 250, 3,  _t('传说级粉嫩厚舌，几乎零污染。')],
    ['m_dragon_tail', _t('亚龙尾肉卷'),     '🐉', 3, S.Z,  760, 200, 620, 400, 12, _t('奇幻异兽尾肉，耐焦极高。')],
    ['m_pure_tender', _t('旧世菲力牛柳'),   '🥩', 3, S.h2, 680, 60,  540, 260, 1,  _t('绝对纯净的中心嫩柳，零污染。')],
    ['m_sky_pigeon',  _t('云端信鸽胸'),     '🕊️', 3, S.dot,520, 70,  410, 220, 2,  _t('娇嫩乳鸽胸肉。')],
    ['m_titan_marrow',_t('泰坦黄金骨髓'),   '🦴', 3, S.v2, 750, 160, 610, 360, 5,  _t('发光的珍稀骨髓。')],
    ['m_frost_ribeye',_t('雪花肋眼芯'),     '🥩', 3, [[0,0],[1,0]],710, 90,  560, 290, 2,  _t('大理石纹顶级肋眼。')],
    ['m_slime_meat',  _t('凝胶史莱姆肉'),   '🟢', 1, S.dot,380, 90,  310, 190, 35, _t('弹跳果冻肉，融化带汁。'), { isLiquid: true }],
    ['m_worm_jerky',  _t('沙虫风干条'),     '🪱', 0, S.h4, 590, 150, 520, 320, 31, _t('坚韧虫肉干。')],
    ['m_mole_paw',    _t('掘地鼹鼠掌'),     '🐾', 1, S.tri,540, 180, 460, 315, 29, _t('软肉掌，胶原满满。')],
    ['m_hyena_steak', _t('笑鬣狗肩肉'),     '🥩', 0, S.h2, 500, 210, 440, 320, 43, _t('带点酸腥的粗纤维瘦肉。')],
    ['m_crab_meat_m', _t('寄居兽钳肉'),     '🦀', 1, S.L,  520, 150, 440, 285, 20, _t('弹牙螯肉。')],
    ['m_elk_rib',     _t('荧光驼鹿排'),     '🍖', 2, S.h3, 640, 170, 510, 330, 18, _t('发微光的鹿排。')],
    ['m_pork_jowl',   _t('双层猪颈肉'),     '🥓', 2, S.h2, 600, 150, 490, 310, 11, _t('脆嫩弹牙的黄金六两。')],
    ['m_quail_pair',  _t('避难所双鹌鹑'),   '🍗', 2, S.h2, 500, 120, 410, 260, 6,  _t('干净培育的小巧禽肉。')],
    ['m_phoenix_wing',_t('余烬火鸟翼'),     '🔥', 3, S.L,  820, 220, 720, 460, 6,  _t('自带余温的传说羽翼肉。')],
    ['m_pure_ham',    _t('伊比利亚末日火腿'),'🍖',3, S.h3, 660, 20,  520, 220, 1,  _t('陈年顶级火腿，生熟皆香。')]
  ]);

  // ---- +44 SEAFOOD (Total 62) ----
  addBatch('sea', [
    ['s_rad_crab_s',  _t('变异小蟹仔'),     '🦀', 0, S.dot,430, 200, 380, 290, 50, _t('壳比肉多的废沟小蟹。')],
    ['s_sludge_carp', _t('淤泥大头鲤'),     '🐟', 0, [[0,0],[1,0],[2,0],[1,1]],490, 210, 430, 320, 54, _t('土腥味极重的肥鲤。')],
    ['s_rust_oyster', _t('铁锈生蚝'),       '🦪', 0, S.dot,410, 170, 350, 260, 46, _t('带金属味的泥蚝。')],
    ['s_dead_shrimp', _t('干瘪废虾干'),     '🦐', 0, S.dot,450, 140, 390, 260, 32, _t('小虾干，煮汤提味。')],
    ['s_mussel_clump',_t('黑水青口贝'),     '🐚', 0, S.h2, 440, 180, 380, 275, 42, _t('粘满油垢的贝类。')],
    ['s_lamprey',     _t('吸盘七鳃鳗'),     '🪱', 0, S.h3, 470, 210, 410, 310, 49, _t('怪异圆口鳗鱼。')],
    ['s_sea_cucumber',_t('橡胶海参'),       '🥒', 1, S.h2, 580, 200, 500, 340, 22, _t('极其耐煮的弹牙海参。')],
    ['s_ink_cuttle',  _t('墨汁乌贼'),       '🦑', 1, S.v2, 510, 150, 430, 285, 25, _t('乌贼，自带黑汁。'), { isLiquid: true }],
    ['s_razor_clam',  _t('剃刀竹蛏'),       '🐚', 1, [[0,0],[0,1]], 480, 140, 410, 270, 19, _t('细长鲜脆蛏子。')],
    ['s_catfish',     _t('双须变异鲶'),     '🐟', 1, S.h3, 530, 180, 460, 315, 26, _t('厚肉鲶鱼。')],
    ['s_conch',       _t('螺旋角海螺'),     '🐚', 1, S.tri,520, 190, 440, 310, 21, _t('硬螺，耐火候。')],
    ['s_anchovy',     _t('盐渍银鱼干'),     '🐟', 1, [[0,0]], 460, 90,  380, 220, 14, _t('咸鲜小鱼。')],
    ['s_octopus_ring',_t('弹力章鱼圈'),     '🐙', 1, S.dot,490, 150, 410, 275, 18, _t('适合快炸的小章鱼。')],
    ['s_abalone_s',   _t('辐射小鲍鱼'),     '🐚', 1, S.dot,540, 140, 450, 290, 16, _t('弹嫩贝肉。')],
    ['s_puffer',      _t('剧毒刺河豚'),     '🐡', 2, S.box,520, 210, 400, 300, 78, _t('极高毒素的河豚！暗黑料理王牌。')],
    ['s_lobster',     _t('装甲大龙虾'),     '🦞', 2, S.bigL,640,180, 520, 340, 16, _t('硬甲龙虾，肉质紧实鲜甜。')],
    ['s_tuna_belly',  _t('蓝鳍金枪鱼腩'),   '🍣', 2, S.box,560, 40,  420, 200, 8,  _t('肥美鱼腩，轻炙即可。')],
    ['s_eel_fillet',  _t('活泉鳗鱼段'),     '🐟', 2, S.h3, 570, 150, 460, 300, 10, _t('脂香丰盈的鳗鱼。')],
    ['s_geoduck',     _t('深泥象拔蚌'),     '🐚', 2, S.L,  530, 110, 420, 250, 14, _t('脆嫩蚌肉。')],
    ['s_snow_crab',   _t('冰川长脚蟹'),     '🦀', 2, S.h4, 600, 150, 480, 310, 11, _t('纤长鲜甜蟹腿。')],
    ['s_mantis_shrimp',_t('拳击螳螂虾'),    '🦐', 2, S.h2, 550, 170, 460, 310, 17, _t('紫壳猛虾。')],
    ['s_sea_bream',   _t('银鳞真鲷鱼'),     '🐟', 2, S.h3, 540, 120, 440, 270, 9,  _t('清甜海鱼。')],
    ['s_coral_fish',  _t('珊瑚荧光鱼'),     '🐠', 2, S.h2, 510, 130, 420, 265, 22, _t('七彩荧光鱼。')],
    ['s_pearl_clam',  _t('双壳珍珠蛤'),     '🦪', 2, [[0,0]], 500, 110, 410, 250, 12, _t('鲜美蛤蜊。')],
    ['s_cod_cheek',   _t('深海鳕鱼腮'),     '🐟', 2, S.dot,520, 110, 420, 255, 7,  _t('蒜瓣般嫩滑鱼肉。')],
    ['s_whale_fat',   _t('鲸脂能量块'),     '🐋', 3, S.box,720, 140, 580, 340, 6,  _t('浓厚海洋脂块。')],
    ['s_leviathan_fin',_t('利维坦鱼翅'),    '🦈', 3, S.tri,740, 180, 600, 380, 8,  _t('传说巨翅，炖汤绝品。')],
    ['s_pure_lobster',_t('纯净旧世波龙'),   '🦞', 3, S.U,  680, 80,  540, 280, 2,  _t('纯净龙虾，几乎零污染。')],
    ['s_crystal_squid',_t('水晶透明鱿'),    '🦑', 3, S.v2, 540, 30,  420, 200, 1,  _t('如冰雕般的稀有鲜鱿。')],
    ['s_gold_pomfret',_t('黄金鲳鱼片'),     '🐟', 3, S.h2, 580, 70,  460, 240, 2,  _t('金泽细嫩鱼柳。')],
    ['s_starfish',    _t('干瘪辐射海星'),   '⭐', 0, [[1,0],[0,1],[1,1],[2,1],[1,2]],  550, 260, 460, 360, 56, _t('硬海星，基本没法直接吃。')],
    ['s_barnacle',    _t('船底藤壶块'),     '🪨', 0, S.dot,620, 280, 500, 390, 48, _t('刮下来的咸味藤壶。')],
    ['s_river_shrimp',_t('浊水青虾'),       '🦐', 0, S.h2, 440, 160, 380, 265, 30, _t('普通青虾。')],
    ['s_silver_bait', _t('银鱼仔团'),       '🐟', 0, S.dot,380, 120, 320, 210, 24, _t('鱼苗团。')],
    ['s_mud_crab',    _t('泥潭青蟹'),       '🦀', 1, S.box,560, 190, 480, 330, 25, _t('肥厚青蟹。')],
    ['s_eel_bone',    _t('酥炸鳗鱼骨'),     '🦴', 1, S.h3, 600, 230, 520, 370, 18, _t('钙质香脆鱼骨。')],
    ['s_clam_meat',   _t('沙蛤肉丁'),       '🐚', 1, S.dot,460, 130, 390, 255, 16, _t('鲜甜蛤肉。')],
    ['s_ray_wing',    _t('辐射鳐鱼翅'),     '🐟', 2, S.tri,590, 180, 470, 320, 31, _t('软骨鱼翅，略带氨味需重料。')],
    ['s_halibut',     _t('冰洋比目鱼'),     '🐟', 2, [[0,0],[1,0]],550, 100, 430, 255, 6,  _t('洁白嫩鱼排。')],
    ['s_red_snapper', _t('赤鲷鱼头'),       '🐟', 2, S.box,610, 160, 490, 320, 11, _t('胶质满满鱼头。')],
    ['s_salmon_roe',  _t('爆浆鲑鱼籽'),     '🟠', 2, S.dot,390, 0,   240, 90,  4,  _t('鲜甜鱼卵。')],
    ['s_king_oyster', _t('皇室巨生蚝'),     '🦪', 3, S.h2, 520, 30,  390, 180, 2,  _t('奶香肥美巨蚝。')],
    ['s_moon_jelly',  _t('月光水晶海蜇'),   '🪼', 3, S.h2, 460, 20,  320, 140, 3,  _t('爽脆晶莹海蜇。')],
    ['s_abyss_pearl', _t('渊海龙涎贝柱'),   '🦪', 3, S.dot,560, 40,  430, 210, 1,  _t('传说级极鲜贝柱。')]
  ]);

  // ---- +44 PLANT & FUNGI (Total 62) ----
  addBatch('plant', [
    ['p_rotten_leaf', _t('烂菜叶团'),       '🥬', 0, [[0,0],[1,0]],340, 160, 300, 230, 48, _t('发黄烂菜叶。')],
    ['p_bitter_root', _t('枯萎苦根'),       '🪵', 0, S.v2, 460, 200, 400, 300, 34, _t('苦涩草根，勉强充饥。')],
    ['p_ash_sprout',  _t('灰土豆芽'),       '🌱', 0, S.dot,350, 90,  290, 185, 22, _t('纤弱芽菜。')],
    ['p_wild_leek',   _t('辐射野韭菜'),     '🌿', 0, S.h3, 390, 100, 330, 210, 26, _t('辛香绿叶。')],
    ['p_rust_melon',  _t('瘪皮小冬瓜'),     '🍈', 0, S.box,520, 150, 440, 290, 20, _t('淡味瓜块。')],
    ['p_sour_plum',   _t('酸涩野梅子'),     '🫐', 0, S.dot,370, 50,  300, 160, 18, _t('极酸野果，能解腻。')],
    ['p_rad_cabbage', _t('紫叶辐射包菜'),   '🥬', 1, S.box,480, 110, 410, 255, 16, _t('紧实脆菜心。')],
    ['p_milk_shroom', _t('鹿奶白蘑菇'),     '🍄', 1, S.dot,470, 100, 390, 240, 14, _t('带奶香的白蘑菇。')],
    ['p_iron_yam',    _t('铁皮山药棍'),     '🍠', 1, S.v3, 590, 170, 500, 330, 12, _t('粉糯块茎。')],
    ['p_flame_chili', _t('地狱灯笼椒'),     '🌶️', 1, S.dot,450, 90,  380, 225, 19, _t('辣度爆表的红椒。')],
    ['p_ghost_fern',  _t('幽灵蕨菜卷'),     '🌿', 1, [[0,0],[0,1]],  460, 120, 390, 250, 23, _t('卷曲嫩蕨菜。')],
    ['p_moss_rice',   _t('变异黑糯米'),     '🌾', 1, [[0,0]], 540, 150, 460, 300, 10, _t('弹软杂粮。')],
    ['p_honey_fig',   _t('辐射无花果'),     '🫒', 1, S.dot,420, 60,  340, 190, 11, _t('蜜甜软果。')],
    ['p_taro_ball',   _t('紫心大芋头'),     '🥔', 1, S.box,610, 180, 520, 340, 13, _t('绵密芋块。')],
    ['p_pumpkin',     _t('铁壳小南瓜'),     '🎃', 1, S.box,620, 170, 530, 345, 9,  _t('甜糯南瓜。')],
    ['p_morel',       _t('蜂窝羊肚菌'),     '🍄', 2, [[0,0]], 520, 110, 420, 260, 10, _t('珍贵野生菌。')],
    ['p_snow_pear',   _t('冻土水晶梨'),     '🍐', 2, S.dot,400, 0,   300, 120, 4,  _t('脆甜多汁梨。'), { isLiquid: true }],
    ['p_emerald_pea', _t('翡翠甜豆荚'),     '🫛', 2, [[0,0]], 450, 80,  360, 210, 6,  _t('清甜豆荚。')],
    ['p_purple_okra', _t('紫晶秋葵'),       '🥬', 2, S.h2, 470, 90,  380, 230, 8,  _t('黏滑脆蔬。')],
    ['p_amber_ginger',_t('老黄姜块'),       '🫚', 2, S.L,  560, 110, 460, 280, 5,  _t('去腥增香老姜。')],
    ['p_night_orchid',_t('夜光兰花蕾'),     '🪻', 2, [[0,0]], 430, 60,  340, 190, 16, _t('奇香食用花蕾。')],
    ['p_chestnut',    _t('焦糖板栗仁'),     '🌰', 2, S.dot,580, 140, 490, 310, 4,  _t('香甜粉糯栗仁。')],
    ['p_red_dates',   _t('干缩红枣串'),     '🍒', 2, S.h2, 510, 80,  410, 240, 3,  _t('补气甜枣。')],
    ['p_white_radish',_t('玉脂白萝卜'),     '🥕', 2, S.v3, 550, 120, 460, 280, 5,  _t('清甜多汁萝卜。')],
    ['p_frost_apple', _t('极地红富士'),     '🍎', 2, S.dot,440, 0,   350, 140, 2,  _t('旧世界冷藏苹果。')],
    ['p_saffron_bud', _t('末日藏红花丝'),   '🌺', 3, S.dot,480, 20,  360, 170, 1,  _t('极稀芳香花蕊。')],
    ['p_gold_bamboo', _t('黄金嫩笋尖'),     '🎋', 3, [[0,0]], 570, 80,  460, 260, 1,  _t('脆甜顶级笋尖。')],
    ['p_black_truffle',_t('黑钻石松露'),    '🍄', 3, S.dot,540, 10,  390, 160, 1,  _t('浓香绝伦的地下黑松露。')],
    ['p_peach_pure',  _t('温室水蜜桃'),     '🍑', 3, S.dot,390, 0,   290, 110, 0,  _t('零污染甜香蜜桃。'), { isLiquid: true }],
    ['p_ginseng',     _t('千年变异参'),     '🫚', 3, S.T,  660, 120, 540, 320, 3,  _t('大补奇根，香气贯鼻。')],
    ['p_nettle',      _t('刺痛荨麻草'),     '🌿', 0, S.h2, 400, 160, 340, 250, 32, _t('煮透才不扎嘴的野菜。')],
    ['p_acorn',       _t('涩味橡子果'),     '🌰', 0, S.dot,510, 210, 440, 320, 25, _t('需多次浸泡或烤透的坚果。')],
    ['p_sea_buckthorn',_t('沙棘酸果'),      '🟠', 0, S.dot,380, 40,  310, 160, 14, _t('酸亮提味野果。')],
    ['p_kelp_shoot',  _t('干瘪海藻芽'),     '🌿', 0, S.h2, 420, 120, 350, 230, 20, _t('略带海腥的芽。')],
    ['p_garlic_sprout',_t('野蒜苔'),        '🥬', 1, S.h3, 470, 110, 390, 245, 11, _t('脆辣蒜苔。')],
    ['p_lotus_seed',  _t('辐射莲子芯'),     '🪷', 1, S.dot,500, 130, 420, 270, 13, _t('微苦清香莲子。')],
    ['p_taro_stem',   _t('酸芋梗段'),       '🎋', 1, S.v2, 460, 130, 390, 255, 17, _t('脆爽芋梗。')],
    ['p_blood_orange',_t('暗红血橙'),       '🍊', 2, S.dot,410, 0,   310, 130, 6,  _t('酸甜多汁柑橘。'), { isLiquid: true }],
    ['p_cloud_ear',   _t('雪耳银花菌'),     '🍄', 2, [[0,0],[1,0]],520, 100, 430, 260, 5,  _t('胶质肥厚银耳。')],
    ['p_pine_nut',    _t('焦香松子仁'),     '🌰', 2, S.dot,490, 90,  400, 240, 3,  _t('油脂醇香坚果。')],
    ['p_kiwi_mutant', _t('毛绒奇异果'),     '🥝', 2, S.dot,390, 0,   280, 110, 4,  _t('酸甜鲜果。')],
    ['p_wasabi_root', _t('鲜山葵根茎'),     '🫚', 3, S.v2, 470, 0,   340, 140, 2,  _t('清烈辛香鲜根。')],
    ['p_cherry_pure', _t('旧世樱桃串'),     '🍒', 3, S.h2, 420, 0,   310, 120, 0,  _t('晶莹零污染樱桃。')],
    ['p_ice_mushroom',_t('冰晶雪灵芝'),     '🍄', 3, [[0,0],[1,0],[2,0],[1,1]],  640, 80,  500, 270, 2,  _t('传说菌王，清香无比。')]
  ]);

  // ---- +40 SEASONINGS (Total 62, all isSeasoning: true) ----
  addBatch('season', [
    ['z_dirty_water', _t('浑泥水滴'),       '💧', 0, S.dot, 300, 150, 260, 210, 55, _t('带土腥的污水。'), { isSeasoning: true, isLiquid: true }],
    ['z_boiler_rust', _t('锅炉水垢粉'),     '🪨', 0, S.dot, 999, 400, 450, 425, 62, _t('极硬的碱垢粉。'), { isSeasoning: true, isLiquid: false }],
    ['z_smoke_soot',  _t('烟囱黑煤灰'),     '⬛', 0, S.dot, 999, 300, 420, 360, 58, _t('烟熏味极重的黑灰。'), { isSeasoning: true, isLiquid: false }],
    ['z_sour_whey',   _t('酸败乳清液'),     '🥛', 0, S.dot, 380, 110, 320, 210, 40, _t('发酸的奶液。'), { isSeasoning: true, isLiquid: true }],
    ['z_bitter_tea',  _t('隔夜浓苦茶汤'),   '🍵', 0, S.dot, 420, 60,  340, 190, 22, _t('能解油腻的苦茶。'), { isSeasoning: true, isLiquid: true }],
    ['z_sand_salt',   _t('粗砂海盐粒'),     '🧂', 0, S.dot, 900, 0,   780, 200, 24, _t('夹杂细沙的盐粒。'), { isSeasoning: true, isLiquid: false }],
    ['z_fish_sauce_bad',_t('腐鱼露汁'),     '🍾', 0, S.v2,  520, 140, 440, 280, 48, _t('奇臭但极鲜的鱼露。'), { isSeasoning: true, isLiquid: true }],
    ['z_rad_pepper',  _t('辐射黑胡椒碎'),   '🌶️', 1, S.dot, 600, 60,  500, 260, 18, _t('辛辣提香碎。'), { isSeasoning: true, isLiquid: false }],
    ['z_ginger_juice',_t('榨老姜汁'),       '🫚', 1, S.dot, 480, 40,  400, 210, 10, _t('去腥一把好手。'), { isSeasoning: true, isLiquid: true }],
    ['z_garlic_powder',_t('脱水蒜粉'),      '🧄', 1, S.dot, 540, 50,  440, 230, 9,  _t('撒上去瞬间喷香。'), { isSeasoning: true, isLiquid: false }],
    ['z_bean_paste',  _t('发酵黄豆酱'),     '🥫', 1, [[0,0]],  560, 80,  460, 260, 14, _t('浓稠咸酱。'), { isSeasoning: true, isLiquid: true }],
    ['z_onion_oil',   _t('葱酥香油'),       '🫒', 1, S.dot, 580, 60,  480, 250, 8,  _t('金黄香葱油。'), { isSeasoning: true, isLiquid: true }],
    ['z_vinegar_rice',_t('陈酿米醋'),       '🍾', 1, S.v2,  460, 20,  380, 180, 7,  _t('温和酸香米醋。'), { isSeasoning: true, isLiquid: true }],
    ['z_chili_oil',   _t('红油辣子酱'),     '🌶️', 1, S.dot, 610, 80,  510, 280, 16, _t('红亮诱人的辣椒油。'), { isSeasoning: true, isLiquid: true }],
    ['z_cumin_seed',  _t('荒原孜然粉'),     '🧂', 1, S.dot, 570, 70,  470, 260, 11, _t('烧烤灵魂香料粉。'), { isSeasoning: true, isLiquid: false }],
    ['z_lemon_juice', _t('鲜榨柠檬露'),     '🍋', 1, S.dot, 390, 0,   300, 120, 4,  _t('酸香解腻汁。'), { isSeasoning: true, isLiquid: true }],
    ['z_malt_syrup',  _t('烤麦芽糖浆'),     '🍯', 1, S.dot, 500, 40,  400, 210, 6,  _t('浓稠甜亮糖浆。'), { isSeasoning: true, isLiquid: true }],
    ['z_sesame_paste',_t('石磨芝麻酱'),     '🥜', 1, S.dot, 530, 50,  430, 220, 8,  _t('香浓绵密麻酱。'), { isSeasoning: true, isLiquid: true }],
    ['z_herb_salt',   _t('百里香草盐'),     '🌿', 2, S.dot, 780, 0,   680, 200, 3,  _t('清香复合调味盐。'), { isSeasoning: true, isLiquid: false }],
    ['z_oyster_sauce',_t('浓缩蚝油露'),     '🍾', 2, [[0,0]],  590, 30,  480, 240, 6,  _t('鲜甜浓汁。'), { isSeasoning: true, isLiquid: true }],
    ['z_butter_cream',_t('融化黄油液'),     '🧈', 2, S.dot, 520, 30,  420, 210, 4,  _t('奶香浓郁金油。'), { isSeasoning: true, isLiquid: true }],
    ['z_curry_block', _t('旧世咖喱块'),     '🟨', 2, [[0,0]],  620, 90,  510, 290, 7,  _t('浓香复合辛香块。'), { isSeasoning: true, isLiquid: false }],
    ['z_coco_milk',   _t('罐装椰浆汁'),     '🥥', 2, S.h2,  490, 20,  390, 190, 4,  _t('甜滑椰浆。'), { isSeasoning: true, isLiquid: true }],
    ['z_red_wine',    _t('地窖干红酒'),     '🍷', 2, S.v2,  510, 30,  400, 200, 5,  _t('醇厚红酒，炖肉绝配。'), { isSeasoning: true, isLiquid: true }],
    ['z_sake_lees',   _t('清酒酒粕酱'),     '🍶', 2, S.dot, 470, 20,  370, 180, 4,  _t('微醺甜香酿造酱。'), { isSeasoning: true, isLiquid: true }],
    ['z_miso_paste',  _t('陈年赤味噌'),     '🥣', 2, S.dot, 580, 50,  470, 240, 5,  _t('浓郁豆香味噌。'), { isSeasoning: true, isLiquid: true }],
    ['z_plum_sauce',  _t('酸梅果酱'),       '🫐', 2, S.dot, 480, 20,  380, 180, 4,  _t('酸甜开胃果酱。'), { isSeasoning: true, isLiquid: true }],
    ['z_mustard_seed',_t('第戎芥末籽酱'),   '🟡', 2, S.dot, 460, 10,  360, 160, 5,  _t('微呛辛香酱。'), { isSeasoning: true, isLiquid: true }],
    ['z_maple_drop',  _t('冰原枫糖浆'),     '🍁', 3, S.dot, 510, 10,  410, 190, 0,  _t('零污染琥珀甜浆。'), { isSeasoning: true, isLiquid: true }],
    ['z_vanilla_bean',_t('香草荚结晶粉'),   '✨', 3, S.dot, 480, 0,   380, 160, 0,  _t('高雅甜香精粉。'), { isSeasoning: true, isLiquid: false }],
    ['z_caviar_salt', _t('鱼籽晶盐粒'),     '🧂', 3, S.dot, 700, 0,   580, 180, 1,  _t('极鲜海味晶盐。'), { isSeasoning: true, isLiquid: false }],
    ['z_saffron_oil', _t('藏红花金油'),     '🫒', 3, S.dot, 550, 0,   430, 190, 0,  _t('金光闪闪的顶级芳香油。'), { isSeasoning: true, isLiquid: true }],
    ['z_pure_broth',  _t('旧世十全高汤'),   '🍲', 3, [[0,0]],  660, 60,  540, 290, 1,  _t('醇厚零污染浓汤底。'), { isSeasoning: true, isLiquid: true }],
    ['z_truffle_salt',_t('白松露海盐'),     '🧂', 3, S.dot, 820, 0,   720, 200, 0,  _t('百搭顶级松露盐。'), { isSeasoning: true, isLiquid: false }],
    ['z_ghost_chili', _t('魔鬼辣精滴'),     '🔥', 2, S.dot, 650, 90,  540, 300, 32, _t('一滴辣翻天的浓缩辣液。'), { isSeasoning: true, isLiquid: true }],
    ['z_toxic_lime',  _t('强酸青柠汁'),     '🧪', 1, S.dot, 360, 40,  290, 150, 38, _t('腐蚀性微强的酸汁。'), { isSeasoning: true, isLiquid: true }],
    ['z_motor_grease',_t('凝固黄油润滑脂'), '🛢️', 0, S.dot, 740, 310, 350, 330, 88, _t('工业润滑脂！极度暗黑。'), { isSeasoning: true, isLiquid: false }],
    ['z_chalk_dust',  _t('石膏白粉'),       '⬜', 0, S.dot, 999, 450, 480, 465, 64, _t('毫无味道的白粉。'), { isSeasoning: true, isLiquid: false }],
    ['z_tea_oil',     _t('山茶籽清油'),     '🫒', 2, S.dot, 610, 40,  500, 250, 2,  _t('清香耐高温植物油。'), { isSeasoning: true, isLiquid: true }],
    ['z_rose_syrup',  _t('蔷薇蜜露'),       '🌹', 3, S.dot, 450, 0,   340, 140, 0,  _t('花香扑鼻的传说蜜露。'), { isSeasoning: true, isLiquid: true }]
  ]);

  // ---- +38 JUNK / VESSELS / RAW PARTS (Total 64) ----
  addBatch('junk', [
    ['j_soda_can',    _t('踩扁汽水罐'),     '🥫', 0, S.h2, 920, 880, 895, 888, 70, _t('扁铝罐，能接少量汤汁。'), { holdsLiquid: true }],
    ['j_rust_bucket', _t('漏底铁水桶'),     '🪣', 0, S.box,960, 910, 925, 918, 76, _t('铁桶，不锁水但能摆大菜。'), { isDryVessel: true }],
    ['j_old_shoe_r',  _t('右脚破皮鞋'),     '👞', 0, S.L,  610, 405, 430, 418, 72, _t('破皮鞋，能兜住液体！'), { holdsLiquid: true }],
    ['j_wood_plank',  _t('裂纹木砧板'),     '🪵', 0, S.h3, 420, 250, 270, 260, 44, _t('厚木板，经典干菜托盘。'), { isDryVessel: true }],
    ['j_steel_tray',  _t('军用不锈钢餐盘'), '🍱', 2, S.box,999, 950, 960, 955, 12, _t('分格铁餐盘，干净且锁液！'), { holdsLiquid: true }],
    ['j_skillet_lid', _t('破铜锅盖'),       '🛡️', 1, S.box,970, 920, 935, 928, 62, _t('凹面锅盖，可盛汤。'), { holdsLiquid: true }],
    ['j_tire_chunk',  _t('橡胶轮胎圈'),     '🛞', 0, S.box,680, 490, 515, 502, 90, _t('厚胎皮，啃起来极硬。')],
    ['j_brick',       _t('红砖半块'),       '🧱', 0, S.h2, 999, 970, 975, 972, 65, _t('废砖块，当器皿压台用。'), { isDryVessel: true }],
    ['j_newspaper',   _t('泛黄旧报纸'),     '📰', 0, S.box,260, 180, 195, 188, 52, _t('废报纸，干菜垫纸。'), { isDryVessel: true }],
    ['j_mask_shell',  _t('防毒面具壳'),     '😷', 1, S.tri,750, 700, 715, 708, 86, _t('橡胶面具壳，可兜汤。'), { holdsLiquid: true }],
    ['j_hubcap',      _t('生锈轮毂盖'),     '💿', 1, S.box,980, 930, 945, 938, 74, _t('金属圆盘，能装很多汤菜。'), { holdsLiquid: true }],
    ['j_bamboo_hat',  _t('破洞竹斗笠'),     '👒', 1, [[1,0],[0,1],[1,1],[2,1],[1,2]],  450, 310, 330, 320, 38, _t('大斗笠，不锁水但气派。'), { isDryVessel: true }],
    ['j_ceramic_shard',_t('大块瓷片'),      '🍽️', 0, S.tri,940, 890, 905, 898, 30, _t('碎瓷片，小巧盛菜盘。'), { isDryVessel: true }],
    ['j_silver_bowl', _t('旧世银汤碗'),     '🥣', 3, S.h2, 999, 955, 965, 960, 2,  _t('传家银碗，纯净无污染！'), { holdsLiquid: true }],
    ['j_gold_platter',_t('镀金宴会大盘'),   '🏆', 3, [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]],  999, 960, 970, 965, 1,  _t('豪华金盘，门面担当！'), { holdsLiquid: true }],
    ['j_rust_pipe',   _t('弯曲铁水管'),     '🔧', 0, S.L,  999, 950, 960, 955, 84, _t('废铁管。')],
    ['j_spring',      _t('生锈弹簧圈'),     '🌀', 0, S.dot,999, 960, 968, 964, 80, _t('金属弹簧。')],
    ['j_gear',        _t('缺齿铁齿轮'),     '⚙️', 1, S.dot,999, 965, 972, 968, 82, _t('硬铁齿轮。')],
    ['j_plastic_bag', _t('破塑料袋'),       '🛍️', 0, S.h2, 240, 170, 180, 175, 88, _t('薄袋子，装汤小心漏。'), { isDryVessel: true }],
    ['j_cloth_glove', _t('油污帆布手套'),   '🧤', 0, S.h2, 370, 290, 305, 298, 66, _t('旧手套。')],
    ['j_wood_spoon',  _t('裂口大木勺'),     '🥄', 0, S.v3, 410, 245, 265, 255, 28, _t('长木勺，能盛一小口汤。'), { holdsLiquid: true }],
    ['j_coconut_shell',_t('半个干椰壳'),    '🥥', 1, S.dot,490, 330, 355, 342, 16, _t('天然小碗！'), { holdsLiquid: true }],
    ['j_lotus_leaf',  _t('干枯大荷叶'),     '🍃', 1, S.box,330, 140, 210, 175, 14, _t('清香干叶盘，不锁水。'), { isDryVessel: true }],
    ['j_glass_jar',   _t('缺盖玻璃罐'),     '🫙', 1, S.v2, 950, 900, 912, 906, 22, _t('透明罐子，盛汤好看。'), { holdsLiquid: true }],
    ['j_battery_dead',_t('漏液废电池'),     '🪫', 0, S.dot,860, 830, 840, 835, 99, _t('剧毒废电池，千万别吃。')],
    ['j_circuit_board',_t('烧焦电路板'),    '🟩', 1, S.h2, 890, 850, 860, 855, 95, _t('绿板，含重金属。')],
    ['j_spark_plug',  _t('废火花塞'),       '🔌', 1, S.dot,960, 920, 930, 925, 86, _t('金属零件。')],
    ['j_canvas_tarp', _t('迷彩帆布片'),     '⛺', 1, [[0,0],[1,0],[0,1],[1,1],[0,2],[1,2]],400, 310, 330, 320, 54, _t('大帆布，适合野餐干菜铺垫。'), { isDryVessel: true }],
    ['j_bone_plate',  _t('巨兽肩胛骨盘'),   '🦴', 2, S.box,890, 820, 840, 830, 36, _t('平整大骨盘。'), { isDryVessel: true }],
    ['j_brass_tray',  _t('铜制天平托盘'),   '⚖️', 2, S.h2, 980, 930, 945, 938, 34, _t('浅铜盘，可盛少许汁。'), { holdsLiquid: true }],
    ['j_stone_slab',  _t('黑曜石板'),       '🪨', 2, S.box,999, 950, 960, 955, 10, _t('天然石板，烤肉极佳器皿。'), { isDryVessel: true }],
    ['j_crystal_dish',_t('水晶棱镜碟'),     '💎', 3, S.h2, 999, 960, 970, 965, 0,  _t('折射星光的水晶碟，零污染！'), { holdsLiquid: true }],
    ['j_rope_coil',   _t('麻绳一捆'),       '🪢', 0, S.box,390, 260, 280, 270, 42, _t('粗糙麻绳。')],
    ['j_charcoal',    _t('黑木炭块'),       '⬛', 0, S.h2, 999, 500, 530, 515, 38, _t('纯碳块。')],
    ['j_tin_funnel',  _t('生锈铁漏斗'),     '📐', 0, S.tri,960, 915, 928, 922, 74, _t('铁漏斗。')],
    ['j_glass_tube',  _t('实验室玻璃管'),   '🧪', 1, [[0,0],[0,1]], 950, 905, 918, 912, 26, _t('细长玻璃管，能装液体。'), { holdsLiquid: true }],
    ['j_coal_shovel', _t('断柄铁煤铲'),     '⛏️', 1, S.bigL,999,945, 955, 950, 76, _t('大铁铲！网红废土摆盘器皿。'), { isDryVessel: true }],
    ['j_iron_kettle', _t('铸铁老茶壶'),     '🫖', 2, S.T,  999, 945, 955, 950, 28, _t('铸铁壶，保温锁液。'), { holdsLiquid: true }]
  ]);

  // ---- Fine materials: seven foods of tier V and three of VI, building materials of III, IV and V ----
  addBatch('meat', [
    ['m_thunder_drum',_t('雷羽兽腿'),       '🍗', 4, S.v2, 650, 200, 540, 350, 3,  _t('羽纹里还留着电，咬下去舌头发麻。')],
    ['m_comet_egg',   _t('彗星蛋'),         '🥚', 5, S.dot,560, 80,  450, 260, 0,  _t('蛋壳上有一道彗尾，蛋黄也是那个形状。')]
  ]);
  addBatch('sea', [
    ['s_mirror_crab', _t('镜甲蟹'),         '🦀', 4, S.box,620, 150, 500, 320, 2,  _t('蟹壳亮得能照出你的脸。')],
    ['s_dusk_clam',   _t('暮光扇贝'),       '🐚', 4, S.dot,500, 80,  400, 220, 2,  _t('太阳下山的时候才肯张开。')]
  ]);
  addBatch('plant', [
    ['p_sun_squash',  _t('日轮南瓜'),       '🎃', 4, S.box,600, 120, 490, 300, 0,  _t('切开以后，厨房会亮一点。')],
    ['p_frost_lotus', _t('霜火莲'),         '🪷', 4, S.dot,520, 60,  420, 230, 0,  _t('外瓣冰凉，花心烫手。莲藕也能吃。')],
    ['p_rift_berry',  _t('裂隙星莓'),       '🫐', 5, S.dot,440, 0,   340, 160, 0,  _t('只长在裂隙边上，每一颗都是星星的样子。')]
  ]);
  addBatch('season', [
    ['z_ember_salt',  _t('余烬火盐'),       '🧂', 4, S.dot, 840, 0,   720, 230, 2,  _t('撒下去会冒一点小火星。又咸又辣。'), { isSeasoning: true, isLiquid: false }],
    ['z_deep_soy',    _t('深窖黑酱'),       '🍾', 4, S.v2,  620, 40,  500, 260, 1,  _t('在地底藏了三十年，一滴就够鲜。'), { isSeasoning: true, isLiquid: true }],
    ['z_void_nectar', _t('虚空花蜜'),       '🍯', 5, S.dot, 520, 0,   410, 180, 0,  _t('没有人见过它是从哪一种花来的。'), { isSeasoning: true, isLiquid: true }]
  ]);
  addBatch('junk', [
    ['j_alloy_plate', _t('合金板'),         '🔩', 2, S.box,999, 970, 980, 975, 40, _t('没有生锈的好钢板，敲起来声音很脆。')],
    ['j_servo',       _t('伺服电机'),       '⚙️', 2, S.box,960, 905, 918, 912, 72, _t('通电就转，力气比人大。')],
    ['j_fiber',       _t('光纤束'),         '🧵', 2, S.v2, 720, 520, 540, 530, 66, _t('另一头亮着的光，不知道从哪里来。')],
    ['j_lens',        _t('精密透镜'),       '🔍', 3, S.dot,999, 960, 970, 965, 18, _t('旧世实验室磨的，一点刮痕也没有。')],
    ['j_memory_core', _t('记忆核心'),       '💾', 3, S.dot,900, 850, 862, 856, 58, _t('里面存着一家餐厅的账本，只有一页亏钱。')],
    ['j_power_cell',  _t('高能电芯'),       '🔋', 3, S.v2, 880, 835, 845, 840, 80, _t('还是满的。小心轻放。')],
    ['j_star_steel',  _t('星铁锭'),         '🌠', 4, S.h2, 999, 980, 988, 984, 6,  _t('陨石炼出来的铁，表面有星星。')],
    ['j_rift_crystal',_t('裂隙晶体'),       '🔮', 4, S.v2, 999, 940, 952, 946, 10, _t('拿在手里，能感觉到另一边的风。')]
  ]);

  // ---- Copies of the three curio foods of the codex (RARES in data.js): copied in the workshop once the original is found (FARM.curio), and cooked like any VI food.
  // Not enumerable, like the evolved finds: lists made from the keys of ITEMS (market, loot, traders, swap orders, draws, codex counts) never hold them; ITEMS[id] still finds them.
  // curio: the id of the original. Never grown, never an evolved find.
  const CURIOS = [
    ['c_carrot',   'x_carrot',   'plant', _t('会唱歌的胡萝卜·复制'), '🥕', 500, 20, 380, 190, _t('原版好好地收在图鉴里。这一根是机器照着做的复制品，可以下锅。')],
    ['c_moonfish', 'x_moonfish', 'sea',   _t('吞月鱼·复制'),         '🐟', 480, 60, 380, 220, _t('原版好好地收在图鉴里。这一条是机器照着做的复制品，可以下锅。')],
    ['c_dino_egg', 'x_dino_egg', 'meat',  _t('围围巾的恐龙蛋·复制'), '🥚', 580, 90, 460, 270, _t('原版好好地收在图鉴里。这一颗是机器照着做的复制品，可以下锅。')]
  ];
  for (const [id, curio, cat, name, ico, charLimit, minC, maxC, peak, desc] of CURIOS)
    Object.defineProperty(ITEMS, id, { value: { name, ico, cat, tier: 5, shape: S.dot, charLimit, edibleRange: [minC, maxC], ediblePeak: peak, pollution: 0, desc, curio } });
  global.RIFT_DATA.CURIOS = CURIOS.map(([id]) => id);

  // ---- Taste of every item, for the dish lab (see "Dish lab" in data.js; the letters are FLAVORS, TEXTURES and TRAITS there) ----
  // Food and building materials: id:flavours it likes/textures it likes/textures it has/traits. The last ones liked stay hidden.
  // Two opposite textures at the start (rg, dw, hs) are liked together: the first outside, the second inside.
  const FOOD_TASTE = `
    rotten_beef:HS/cd/w/m mutant_rat:HT/cd/h/ jerky_beef:HW/swr/dh/ monster_loin:HTO/cdg/e/m mutant_wagyu:THO/crw/s/ pure_wagyu:TOBS/rgw/s/
    roach_skewer:HT/ch/r/m canned_spam:TS/ce/s/ dog_rib:HT/csw/he/ boar_belly:TW/crd/e/ deer_tongue:TS/cgd/s/ crow_wing:HW/cd/e/m
    sludge_liver:SH/edr/sw/pm chitin_wing:OH/crd/h/ titan_bone:TOH/csw/h/ cyber_bacon:WTB/crd/s/ frost_venison:SHW/csw/h/ phoenix_egg:TOSH/rgh/w/
    rad_fish:SH/cd/sw/pm rust_loach:SH/cd/sw/m glow_shrimp:ST/rwe/s/ mutant_squid:HOT/ecd/s/m crystal_crab:STO/swe/h/ pure_salmon:STHO/ehd/s/
    acid_jelly:HT/er/sw/pn oil_clam:HO/we/s/m rust_snail:HN/ce/h/m neon_eel:WT/cgd/s/ wire_octopus:HT/cre/w/n mud_frog:HN/crs/ew/m salt_kelp:ST/we/g/P
    glass_prawn:STO/rew/s/ steel_turtle:TBN/swg/h/m abyss_scallop:TOW/ehc/s/ amber_caviar:TSOW/hew/s/ glacier_uni:TSOH/ehg/sw/ mold_moss:HT/cd/sw/p
    acid_herb:WT/ew/r/Po deer_mushroom:OT/scw/e/ glow_spore_cap:TOH/cdg/w/pn sweet_tuber:WO/gcd/h/t ruin_truffle:OTWB/dwh/s/ rad_turnip:TS/sw/rh/
    thorn_cactus:ST/ce/hw/w ash_bamboo:TO/sew/r/ smog_onion:TO/sc/r/nM rust_potato:TO/cg/h/ blue_corn:WO/swc/r/ spore_lotus:TS/gsw/r/
    ember_pepper:TS/cds/r/ velvet_ear:SHT/ehd/s/ crystal_melon:TSW/hdc/rw/h star_berry:WSO/hde/sw/ golden_matsutake:OTSW/cew/s/ rotten_boot:TO/ce/h/m
    cracked_bowl:TS/cr/h/ guitar_case:OW/crs/hd/ rust_plate:OS/cg/hd/ tough_leather:TS/ce/hd/m wet_mud:TB/dh/sw/m old_cloth:SO/ch/sd/
    banana_leaf:TO/csw/e/M scrap_wire:SO/ces/d/pn broken_glass:WT/cg/hr/p char_wood:WO/wg/cd/M old_battery:SWT/ecd/h/pn pot_bottom:OT/cwr/h/
    empty_can:ST/cr/h/ rust_helmet:TS/cwe/h/ broken_kettle:ST/wcr/h/ tin_lunchbox:TW/wc/h/ beast_pelvis:TOB/crw/h/ cracked_pot:TO/gwc/hd/
    plastic_bottle:SW/eg/h/p oil_drum_lid:OH/cwr/h/p porcelain_plate:WST/cwr/h/ rust_nail:SB/cr/h/p rubber_tire:OH/cs/e/pm cardboard_box:TS/cr/sw/
    copper_coil:SW/cre/h/p ember_heart:HTOB/rgdh/se/m sunfin:STHO/rgdh/s/ lava_cap:OTHW/wces/g/n rift_steak:TOHSW/rgdh/s/n nebula_eel:SWHTN/rghd/sw/m
    moon_bloom:WOTSB/rged/sw/pn m_rat_tail:HT/dr/c/ m_lizard_leg:OS/sw/dh/ m_canned_beef:HT/cw/s/ m_crow_breast:WS/cw/h/ m_maggot_cake:OT/rd/s/
    m_blood_sausage:HS/cr/g/m m_bat_wing:TH/ce/r/m m_scorp_tail:HN/dcr/e/pn m_spider_leg:SO/swc/h/p m_hound_neck:TH/gws/e/m m_pork_rind:TS/rcd/e/
    m_yak_tongue:TH/crw/e/ m_ox_tripe:HN/swe/h/m m_duck_gizzard:HN/cdh/r/ m_goat_chop:HT/scw/e/m m_deer_shank:TW/gsw/h/ m_frog_back:HN/weg/s/
    m_snake_steak:TH/dcr/s/m m_boar_cheek:WTH/cew/s/ m_beast_heart:HTB/dcr/ew/pm m_mutant_rib:THO/csr/e/ m_chimera_chop:SHN/crs/ew/pm
    m_amber_ham:WBO/srw/dh/ m_frost_liver:SWT/ceh/sw/m m_crystal_egg:TOS/seg/h/ m_lamb_saddle:HTN/cdr/e/m m_duck_confit:SWB/rcd/s/ m_bison_hump:TBH/csg/e/
    m_wagyu_tongue:TSOB/rgd/se/ m_dragon_tail:HTNO/rgs/eh/m m_pure_tender:TOBW/rgd/s/ m_sky_pigeon:TWBO/rgw/s/ m_titan_marrow:TSBH/rgd/s/
    m_frost_ribeye:TOBS/rgw/s/ m_slime_meat:SW/drh/gw/p m_worm_jerky:HT/rs/dh/ m_mole_paw:TW/gsc/e/m m_hyena_steak:HT/cs/hd/m m_crab_meat_m:ST/rhc/e/
    m_elk_rib:TBS/cgs/h/ m_pork_jowl:THS/crd/e/ m_quail_pair:TWH/cdr/e/ m_phoenix_wing:HTWO/rgd/e/ m_pure_ham:WOBS/ser/dh/ s_rad_crab_s:HS/cr/h/m
    s_sludge_carp:SH/cd/sw/m s_rust_oyster:SH/cd/sw/m s_dead_shrimp:OH/rw/d/m s_mussel_clump:HB/wg/s/m s_lamprey:BS/cr/ew/pm s_sea_cucumber:TO/gcs/e/
    s_ink_cuttle:ON/sec/w/m s_razor_clam:HO/wer/s/ s_catfish:HS/csg/w/m s_conch:HB/ewc/h/ s_anchovy:HW/rcs/d/ s_octopus_ring:TH/rhd/s/
    s_abalone_s:TO/wsc/e/ s_puffer:STN/hdr/s/pn s_lobster:TOS/sew/h/ s_tuna_belly:TSH/hcd/sg/ s_eel_fillet:WTN/cgd/s/ s_geoduck:TSH/ehd/s/
    s_snow_crab:STO/ewc/r/ s_mantis_shrimp:THN/swc/h/ s_sea_bream:STO/wgc/s/ s_coral_fish:HST/cdg/s/p s_pearl_clam:BTO/wer/s/ s_cod_cheek:TSO/wgc/s/
    s_whale_fat:TSBH/chd/sg/m s_leviathan_fin:TSOW/hsw/re/ s_pure_lobster:TOSW/esw/h/ s_crystal_squid:STOH/ehd/s/ s_gold_pomfret:TSWO/dwc/s/
    s_starfish:SH/cs/h/m s_barnacle:SO/cw/h/m s_river_shrimp:TH/rw/s/ s_silver_bait:TH/ew/s/ s_mud_crab:BS/gsw/h/m s_eel_bone:TH/cre/h/
    s_clam_meat:TH/wge/s/ s_ray_wing:SHN/dcs/e/pm s_halibut:SOT/wcr/s/ s_red_snapper:HST/gcs/e/ s_salmon_roe:TWS/hed/sw/ s_king_oyster:SOTH/hcd/s/
    s_moon_jelly:SHNO/hsd/r/ s_abyss_pearl:TOWS/ehd/s/ p_rotten_leaf:SH/dc/sw/m p_bitter_root:WT/wc/hd/P p_ash_sprout:SH/ec/r/ p_wild_leek:TO/cg/w/M
    p_rust_melon:TO/cg/sw/h p_sour_plum:WT/dh/s/Po p_rad_cabbage:SH/wsc/r/ p_milk_shroom:TO/scw/e/Nh p_iron_yam:WS/gsc/r/t p_flame_chili:ST/dcs/r/n
    p_ghost_fern:SN/dhe/g/pw p_moss_rice:WT/cwr/ge/ p_honey_fig:WS/dhc/s/b p_taro_ball:WO/gsc/h/s p_pumpkin:WT/crd/g/s p_morel:TOB/swc/e/
    p_snow_pear:WBS/hgw/r/ p_emerald_pea:TWO/ghc/r/ p_purple_okra:STH/dhc/gw/ p_amber_ginger:WTS/dcs/h/M p_night_orchid:WOS/dge/r/M p_chestnut:WTO/csd/g/
    p_red_dates:WBT/gsw/d/P p_white_radish:TSH/swg/r/Mo p_frost_apple:WSO/hdc/r/t p_saffron_bud:WTOB/ech/d/N p_gold_bamboo:TOWS/hsc/r/
    p_black_truffle:TOBW/scw/h/ p_peach_pure:WSOB/hdg/sw/ p_ginseng:WBTO/dwg/h/PN p_nettle:OT/ws/hr/n p_acorn:WT/sw/hd/ p_sea_buckthorn:WT/hd/s/
    p_kelp_shoot:SO/ew/d/ p_garlic_sprout:TH/sce/r/M p_lotus_seed:WT/gsw/h/P p_taro_stem:HT/dce/r/n p_blood_orange:WBT/hdc/w/ p_cloud_ear:WST/ghd/e/P
    p_pine_nut:TWH/rdh/c/ p_kiwi_mutant:WTS/hde/sw/ p_wasabi_root:TSOW/dwh/r/MP p_cherry_pure:WBOS/hdg/s/ p_ice_mushroom:TWOS/gsd/hr/P j_soda_can:SW/cr/h/
    j_rust_bucket:ST/cw/h/ j_old_shoe_r:TO/ce/sd/m j_wood_plank:WO/cg/hd/ j_steel_tray:TSO/crw/h/ j_skillet_lid:TO/cwr/h/ j_tire_chunk:OH/cs/eh/pm
    j_brick:TO/cg/hd/ j_newspaper:ST/ch/sd/ j_mask_shell:SO/crs/e/pm j_hubcap:OT/cwr/h/ j_bamboo_hat:WT/cwg/hd/ j_ceramic_shard:TW/cr/h/
    j_silver_bowl:WTSO/crw/h/ j_gold_platter:WOST/crw/h/ j_rust_pipe:SO/cw/h/ j_spring:HS/cr/he/ j_gear:OT/cwr/h/ j_plastic_bag:TO/ce/s/p
    j_cloth_glove:TS/ch/s/m j_wood_spoon:WO/cw/hd/ j_coconut_shell:WO/gcw/hd/ j_lotus_leaf:TO/wcs/d/M j_glass_jar:WS/cwr/h/ j_battery_dead:WT/cd/w/pn
    j_circuit_board:OS/cer/h/pn j_spark_plug:OH/cre/h/n j_canvas_tarp:TS/ceh/d/ j_bone_plate:TOB/csw/h/ j_brass_tray:STO/crw/h/ j_stone_slab:TOH/crw/h/
    j_crystal_dish:WTSB/crw/h/ j_rope_coil:TS/cs/d/ j_charcoal:WO/gw/cd/MP j_tin_funnel:OS/cr/h/ j_glass_tube:SW/cwr/h/ j_coal_shovel:OT/cwr/h/
    j_iron_kettle:BOT/cwr/h/
    m_thunder_drum:HTOS/cdrs/we/n m_comet_egg:TOSWH/ehrc/s/ s_mirror_crab:STOW/rgde/hw/ s_dusk_clam:TOWS/ehdc/s/ p_sun_squash:WOTS/rgsd/h/ p_frost_lotus:SWTO/hsde/r/
    p_rift_berry:WSOTB/hdrc/sw/ j_alloy_plate:TOS/crw/hd/ j_servo:OST/ceg/h/p j_fiber:TWS/ces/d/n j_lens:WSTO/cgs/hr/ j_memory_core:SOTB/cre/h/n j_power_cell:SHWT/ecd/h/p
    j_star_steel:TBOS/cwre/hd/ j_rift_crystal:SWTO/cgde/hr/n
    c_carrot:WSTOB/hdec/r/ c_moonfish:STOWN/crhd/sw/ c_dino_egg:TOSWH/ehcd/s/`;
  // Seasonings: id:flavours it brings/traits.
  const SPICE_TASTE = `
    acid_rain:S/M waste_oil:O/p rust_powder:B/ ash_salt:T/ rad_chili:H/M black_garlic:W/M old_soy:T/M wild_honey:W/PNs monster_broth:T/m stardust_sugar:W/Nb
    vinegar_dregs:S/Mw coal_ash:B/MPs rust_brine:T/p spore_oil:O/ smoked_paprika:H/ cheese_dust:T/Nh rice_wine:W/M wasabi_paste:H/nM truffle_oil:O/M
    bone_marrow_oil:O/ nectar_glaze:W/N pure_sea_salt:T/M z_dirty_water:B/m z_boiler_rust:B/p z_smoke_soot:B/p z_sour_whey:S/mN z_bitter_tea:B/Po
    z_sand_salt:T/b z_fish_sauce_bad:T/m z_rad_pepper:NH/M z_ginger_juice:H/M z_garlic_powder:H/M z_bean_paste:T/M z_onion_oil:O/M z_vinegar_rice:S/Mt
    z_chili_oil:HO/ z_cumin_seed:H/M z_lemon_juice:S/MNw z_malt_syrup:W/b z_sesame_paste:O/ z_herb_salt:T/MP z_oyster_sauce:TW/ z_butter_cream:O/Nh
    z_curry_block:HN/M z_coco_milk:W/Nh z_red_wine:BS/M z_sake_lees:W/M z_miso_paste:T/M z_plum_sauce:SW/Po z_mustard_seed:HS/M z_maple_drop:W/
    z_vanilla_bean:W/M z_caviar_salt:T/ z_saffron_oil:O/PN z_pure_broth:T/MP z_truffle_salt:TO/M z_ghost_chili:HN/n z_toxic_lime:S/pM z_motor_grease:O/p
    z_chalk_dust:B/Ps z_tea_oil:O/P z_rose_syrup:W/M
    z_ember_salt:TH/M z_deep_soy:TO/M z_void_nectar:WS/PMN`;
  const TASTE = global.RIFT_DATA.TASTE;
  for (const row of FOOD_TASTE.trim().split(/\s+/)) { const [id, rest] = row.split(':'), [flav, tex, own, traits] = rest.split('/'); TASTE[id] = { flav, tex, own, traits }; }
  for (const row of SPICE_TASTE.trim().split(/\s+/)) { const [id, rest] = row.split(':'), [flav, traits] = rest.split('/'); TASTE[id] = { flav, tex: '', own: '', traits }; }
  // ---- What an item looks like in the storage box, and so how many cells it takes. ----
  // The picture decides the shape: "id picture", and a number after it draws a 1 x 1 picture as a big one (2 x 2) or the other way round.
  // "picture=name": on a plate (plating-data.js) the item uses the food or seasoning of that name.
  // One cell is about a fist. 1: egg, onion, tin, jar, powder. 2: bottle, drumstick, steak, glove, low shoe. 3 in a row: eel, lobster, leek, shovel.
  // 4 in a square: boot, pot, helmet, big crab. 6: guitar, whole ham, tarpaulin, banquet platter. Always a full rectangle, so the picture fills its cells.
  const PICTURE_OF = `
    rotten_beef mince_old=steak_dull, mutant_rat drum, jerky_beef jerky, monster_loin roast_two, mutant_wagyu wagyu_mutant=steak, pure_wagyu steak, roach_skewer skewer_dark,
    canned_spam tin_open, dog_rib ribs, boar_belly bacon_long, deer_tongue tongue_deer=tongue, crow_wing wing, sludge_liver liver, chitin_wing beetlewing=cricket,
    titan_bone bone, cyber_bacon bacon, frost_venison steak_frost=steak_dark, phoenix_egg egg, ember_heart heart, rift_steak steak_rift, m_rat_tail skewer,
    m_lizard_leg drum_green, m_canned_beef tin_meat=tin_red, m_crow_breast fillet_dark, m_maggot_cake cake, m_blood_sausage sausage, m_bat_wing batwing,
    m_scorp_tail scorptail, m_spider_leg spiderleg, m_hound_neck houndneck, m_pork_rind rind, m_yak_tongue tongue_yak, m_ox_tripe tripe,
    m_duck_gizzard gizzard, m_goat_chop chop, m_deer_shank shank, m_frog_back frogback=fillet_white, m_snake_steak snakesteak=scallop, m_boar_cheek steak_dark,
    m_beast_heart heart_beast, m_mutant_rib tomahawk, m_chimera_chop chimera, m_amber_ham ham_amber=ham, m_frost_liver liver_pale, m_crystal_egg egg_blue,
    m_lamb_saddle saddle, m_duck_confit drum_gold, m_bison_hump roast, m_wagyu_tongue tongue, m_dragon_tail dragontail, m_pure_tender loin,
    m_sky_pigeon fillet, m_titan_marrow marrow, m_frost_ribeye ribeye, m_slime_meat slime, m_worm_jerky worm, m_mole_paw paw, m_hyena_steak steak_dull,
    m_crab_meat_m claw, m_elk_rib ribs_elk, m_pork_jowl jowl, m_quail_pair birds, m_phoenix_wing wing_fire, m_pure_ham ham,
    rad_fish fish_green, rust_loach loach, glow_shrimp shrimp, mutant_squid squid, crystal_crab crab_ice, pure_salmon fish_long, acid_jelly jelly_acid,
    oil_clam clam_river=mussel, rust_snail snail, neon_eel eel, wire_octopus tentacle, mud_frog frog, salt_kelp kelp_knot=kelp, glass_prawn shrimp_blue, steel_turtle turtle,
    abyss_scallop scallop_giant=clam, amber_caviar caviar=roe, glacier_uni urchin, sunfin fish_red, nebula_eel eel_star, s_rad_crab_s crab 1, s_sludge_carp carp=fish_mud,
    s_rust_oyster oyster, s_dead_shrimp shrimp_dry, s_mussel_clump mussel, s_lamprey eel_mud, s_sea_cucumber cucumber, s_ink_cuttle squid_ink,
    s_razor_clam razor, s_catfish fish_mud, s_conch conch, s_anchovy minnows, s_octopus_ring squidring, s_abalone_s clam_brown, s_puffer puffer,
    s_lobster lobster, s_tuna_belly fishfillet_pink, s_eel_fillet fishfillet=fish_brown, s_geoduck geoduck, s_snow_crab crab_snow, s_mantis_shrimp mantis,
    s_sea_bream fish_silver, s_coral_fish fish_orange, s_pearl_clam clam 1, s_cod_cheek fillet_white, s_whale_fat fatblock, s_leviathan_fin fin,
    s_pure_lobster lobster_blue, s_crystal_squid squid_glass, s_gold_pomfret fish_gold, s_starfish starfish, s_barnacle barnacle,
    s_river_shrimp shrimp_green, s_silver_bait baitball, s_mud_crab crab_green, s_eel_bone fishbone, s_clam_meat clammeat, s_ray_wing ray,
    s_halibut fish_brown, s_red_snapper fishhead, s_salmon_roe roe, s_king_oyster oyster_king, s_moon_jelly jelly, s_abyss_pearl scallop,
    mold_moss moss, acid_herb greens, deer_mushroom shroom_orange, glow_spore_cap shroom, sweet_tuber yam, ruin_truffle truffle_white,
    rad_turnip radish_red, thorn_cactus cactus, ash_bamboo shoot_ash=shoot, smog_onion onion, rust_potato potato, blue_corn corn_blue, spore_lotus lotusroot,
    ember_pepper pepper, velvet_ear earfungus, crystal_melon melon, star_berry grapes, golden_matsutake shroom_gold, lava_cap shroom_red,
    moon_bloom shroom_moon, p_rotten_leaf greens_old, p_bitter_root root_old, p_ash_sprout sprout, p_wild_leek leek, p_rust_melon melon_old,
    p_sour_plum plum, p_rad_cabbage greens_red, p_milk_shroom shroom_white, p_iron_yam yamstick, p_flame_chili pepper_hell, p_ghost_fern fern, p_moss_rice rice,
    p_honey_fig fig, p_taro_ball beet, p_pumpkin pumpkin, p_morel morel, p_snow_pear pear, p_emerald_pea peapod, p_purple_okra okra, p_amber_ginger ginger,
    p_night_orchid flower, p_chestnut chestnut, p_red_dates dates, p_white_radish radish, p_frost_apple apple, p_saffron_bud flower_red,
    p_gold_bamboo shoot, p_black_truffle truffle_black, p_peach_pure peach, p_ginseng root, p_nettle herb, p_acorn acorn, p_sea_buckthorn berries_orange,
    p_kelp_shoot kelp, p_garlic_sprout leek_garlic, p_lotus_seed seed, p_taro_stem leek_taro, p_blood_orange orange, p_cloud_ear earfungus_white,
    p_pine_nut pinenut, p_kiwi_mutant kiwi, p_wasabi_root root_green, p_cherry_pure cherries, p_ice_mushroom shroom_ice,
    acid_rain drop, waste_oil oilcan, rust_powder powder_rust, ash_salt shaker_grey, rad_chili powder_red, black_garlic jar_black, old_soy bottle_dark,
    wild_honey honey, monster_broth soup, stardust_sugar powder_star, vinegar_dregs flask, coal_ash powder_plant=powder_black, rust_brine jar_rust,
    spore_oil cruet_spore=cruet_green, smoked_paprika powder_paprika, cheese_dust cheese, rice_wine bottle_white, wasabi_paste jar_green, truffle_oil cruet_dark,
    bone_marrow_oil bonejelly=bone_jelly, nectar_glaze caramel=honey, pure_sea_salt shaker, z_dirty_water drop_mud, z_boiler_rust powder_grey, z_smoke_soot powder_black,
    z_sour_whey jar_white, z_bitter_tea tea, z_sand_salt powder_sand, z_fish_sauce_bad bottle_gold, z_rad_pepper powder_pepper,
    z_ginger_juice cruet_yellow, z_garlic_powder powder_cream, z_bean_paste jar_tan, z_onion_oil cruet_amber, z_vinegar_rice bottle, z_chili_oil jar_red,
    z_cumin_seed powder_brown, z_lemon_juice lemon, z_malt_syrup jar_amber, z_sesame_paste jar_sesame=jar_tan, z_herb_salt shaker_green, z_oyster_sauce bottle_oyster=bottle_dark,
    z_butter_cream butter, z_curry_block curry, z_coco_milk tin_white, z_red_wine bottle_wine, z_sake_lees jar_lees=jar_white, z_miso_paste jar_miso,
    z_plum_sauce jar_purple, z_mustard_seed jar_yellow, z_maple_drop maple, z_vanilla_bean powder_vanilla=powder_cream, z_caviar_salt shaker_roe,
    z_saffron_oil cruet_gold, z_pure_broth soup_gold, z_truffle_salt shaker_gold, z_ghost_chili chili, z_toxic_lime flask_green,
    z_motor_grease oilcan_yellow, z_chalk_dust powder_white, z_tea_oil cruet_green, z_rose_syrup jar_pink,
    rotten_boot boot, cracked_bowl bowl_empty, guitar_case guitar, rust_plate steel, tough_leather leather, wet_mud mud, old_cloth cloth,
    banana_leaf bigleaf, scrap_wire cable, broken_glass shard, char_wood log, old_battery battery, pot_bottom pan, empty_can tin, rust_helmet helmet,
    broken_kettle kettle, tin_lunchbox lunchbox, beast_pelvis pelvis, cracked_pot pot, plastic_bottle halfbottle, oil_drum_lid lid, porcelain_plate plate,
    rust_nail nails, rubber_tire tread, cardboard_box cardboard, copper_coil copper, j_soda_can tin_red, j_rust_bucket bucket, j_old_shoe_r shoe,
    j_wood_plank board, j_steel_tray tray, j_skillet_lid lid_copper, j_tire_chunk tire, j_brick brick, j_newspaper paper, j_mask_shell mask,
    j_hubcap hubcap, j_bamboo_hat hat, j_ceramic_shard shard_white, j_silver_bowl bowl_silver, j_gold_platter platter, j_rust_pipe pipe, j_spring spring,
    j_gear gear, j_plastic_bag bag, j_cloth_glove glove, j_wood_spoon spoon, j_coconut_shell coconut, j_lotus_leaf lotusleaf, j_glass_jar jar_glass,
    j_battery_dead battery_dead, j_circuit_board circuit, j_spark_plug plug, j_canvas_tarp tarp, j_bone_plate scapula, j_brass_tray bowl_brass,
    j_stone_slab slab, j_crystal_dish plate_crystal, j_rope_coil rope, j_charcoal coal, j_tin_funnel funnel, j_glass_tube tube, j_coal_shovel shovel,
    j_iron_kettle kettle_iron,
    m_thunder_drum drum_thunder, m_comet_egg egg_comet, s_mirror_crab crab_mirror, s_dusk_clam clam_dusk, p_sun_squash squash_sun, p_frost_lotus lotus_frost,
    p_rift_berry berry_rift, z_ember_salt shaker_ember, z_deep_soy bottle_deep, z_void_nectar jar_void, j_alloy_plate alloy, j_servo servo, j_fiber fiber,
    j_lens lens, j_memory_core memchip, j_power_cell powercell, j_star_steel ingot_star, j_rift_crystal crystal_rift,
    plan scroll, supply signal, chest crate,`;
  // places: rows 0 to 23 by tools/pack/build.py; single pictures are added or replaced with tools/pack/add.py. One item, one picture of its own. Cells of art/pack.webp: column, row, width, height.
  const SHEET = [24, 31], PLACES = { carrot_song: '0 29 1 2', fish_moon: '1 29 2 2', egg_scarf: '3 29 2 2', ham_amber: '18 24 2 4', heart_beast: '20 24 2 2', saddle: '22 24 2 2', ribs_elk: '0 26 2 2', chimera: '2 26 2 2', scallop_giant: '4 26 2 2', oyster_king: '6 26 2 2', kelp_knot: '8 26 1 2', shoot_ash: '9 26 1 2', bottle_oyster: '10 26 1 2', carp: '11 26 3 1', jowl: '14 26 2 1', mince_old: '16 26 2 1', houndneck: '20 26 2 1', wagyu_mutant: '22 26 2 1', ribeye: '11 27 2 1', steak_frost: '13 27 2 1', tongue_deer: '15 27 2 1', tongue_yak: '20 27 2 1', gizzard: '17 27 1 1', frogback: '22 27 1 1', snakesteak: '0 28 1 1', clammeat: '1 28 1 1', tin_meat: '2 28 1 1', clam_river: '3 28 1 1', caviar: '4 28 1 1', pepper_hell: '5 28 1 1', bonejelly: '6 28 1 1', cruet_spore: '7 28 1 1', caramel: '8 28 1 1', jar_sesame: '9 28 1 1', jar_lees: '10 28 1 1', powder_plant: '11 28 1 1', powder_vanilla: '12 28 1 1', baitball: '13 28 1 1',
    crab_mirror: '0 24 2 2', squash_sun: '2 24 2 2', alloy: '4 24 2 2', servo: '6 24 2 2', drum_thunder: '8 24 1 2', bottle_deep: '9 24 1 2', fiber: '10 24 1 2',
    powercell: '11 24 1 2', crystal_rift: '12 24 1 2', ingot_star: '13 24 2 1', clam_dusk: '13 25 1 1', lotus_frost: '14 25 1 1', shaker_ember: '15 24 1 1', egg_comet: '15 25 1 1', berry_rift: '16 24 1 1',
    jar_void: '16 25 1 1', lens: '17 24 1 1', memchip: '17 25 1 1', guitar: '0 0 2 4', ham: '2 0 2 4', wing_fire: '4 0 2 4', platter: '6 0 2 3', tarp: '8 0 2 3', bigleaf: '10 0 1 3', bone: '11 0 1 3', dragontail: '12 0 1 3', leek: '13 0 1 3', leek_garlic: '14 0 1 3', leek_taro: '15 0 1 3', lobster: '16 0 1 3', lobster_blue: '17 0 1 3', pipe: '18 0 1 3', radish: '19 0 1 3', radish_red: '20 0 1 3', shovel: '21 0 1 3', spiderleg: '22 0 1 3', spoon: '23 0 1 3', tomahawk: '6 3 1 3', yamstick: '7 3 1 3', boot: '8 3 2 2', bucket: '10 3 2 2', cable: '12 3 2 2', cardboard: '14 3 2 2', clam: '16 3 2 2', crab: '18 3 2 2', crab_green: '20 3 2 2', crab_ice: '22 3 2 2', crab_snow: '0 4 2 2', crate: '2 4 2 2', egg: '4 4 2 2', fatblock: '8 5 2 2', fin: '10 5 2 2', greens_red: '12 5 2 2', hat: '14 5 2 2', helmet: '16 5 2 2', hubcap: '18 5 2 2', jelly: '20 5 2 2', kettle: '22 5 2 2', kettle_iron: '0 6 2 2', lid: '2 6 2 2', lid_copper: '4 6 2 2', lotusleaf: '6 6 2 2', mask: '8 7 2 2', melon: '10 7 2 2', melon_old: '12 7 2 2', pan: '14 7 2 2', pelvis: '16 7 2 2', plate: '18 7 2 2', pot: '20 7 2 2', puffer: '22 7 2 2', pumpkin: '0 8 2 2', ray: '2 8 2 2', ribs: '4 8 2 2', roast: '6 8 2 2', roast_two: '8 9 2 2', scapula: '10 9 2 2', shroom_ice: '12 9 2 2', slab: '14 9 2 2', steel: '16 9 2 2', tire: '18 9 2 2', tray: '20 9 2 2', tripe: '22 9 2 2', turtle: '0 10 2 2', battery: '2 10 1 2', battery_dead: '3 10 1 2', board: '4 10 1 2', bottle: '5 10 1 2', bottle_dark: '6 10 1 2', bottle_gold: '7 10 1 2', bottle_white: '8 11 1 2', bottle_wine: '9 11 1 2', cactus: '10 11 1 2', chop: '11 11 1 2', corn_blue: '12 11 1 2', drum: '13 11 1 2', drum_gold: '14 11 1 2', drum_green: '15 11 1 2', fern: '16 11 1 2', geoduck: '17 11 1 2', glove: '18 11 1 2', grapes: '19 11 1 2', halfbottle: '20 11 1 2', herb: '21 11 1 2', kelp: '22 11 1 2', marrow: '23 11 1 2', paper: '0 12 1 2', razor: '1 12 1 2', root: '2 12 1 2', root_green: '3 12 1 2', root_old: '4 12 1 2', rope: '5 12 1 2', scorptail: '6 12 1 2', scroll: '7 12 1 2', shard: '8 13 1 2', shard_white: '9 13 1 2', shoot: '10 13 1 2', squid: '11 13 1 2', squid_glass: '12 13 1 2', squid_ink: '13 13 1 2', tentacle: '14 13 1 2', tube: '15 13 1 2', wing: '16 13 1 2', bacon_long: '17 13 3 1', eel: '20 13 3 1', eel_mud: '0 14 3 1', eel_star: '3 14 3 1', fish_long: '17 14 3 1', fish_mud: '20 14 3 1', fish_red: '0 15 3 1', fishbone: '3 15 3 1', jerky: '6 15 3 1', tread: '9 15 3 1', worm: '12 15 3 1', bacon: '6 14 2 1', batwing: '15 15 2 1', birds: '17 15 2 1', circuit: '19 15 2 1', cloth: '21 15 2 1', cucumber: '0 16 2 1', fish_brown: '2 16 2 1', fish_gold: '4 16 2 1', fish_green: '6 16 2 1', fish_orange: '8 16 2 1', fish_silver: '10 16 2 1', fishfillet: '12 16 2 1', fishfillet_pink: '14 16 2 1', leather: '16 16 2 1', liver: '18 16 2 1', liver_pale: '20 16 2 1', loach: '22 16 2 1', log: '0 17 2 1', loin: '2 17 2 1', lotusroot: '4 17 2 1', lunchbox: '6 17 2 1', mantis: '8 17 2 1', rind: '10 17 2 1', sausage: '12 17 2 1', shank: '14 17 2 1', shoe: '16 17 2 1', skewer: '18 17 2 1', skewer_dark: '20 17 2 1', steak: '22 17 2 1', steak_dark: '0 18 2 1', steak_dull: '2 18 2 1', steak_rift: '4 18 2 1', tongue: '6 18 2 1', yam: '8 18 2 1', acorn: '23 13 1 1', apple: '23 14 1 1', bag: '23 15 1 1', barnacle: '10 18 1 1', beet: '11 18 1 1', berries_orange: '12 18 1 1', bowl_brass: '13 18 1 1', bowl_empty: '14 18 1 1', bowl_silver: '15 18 1 1', brick: '16 18 1 1', butter: '17 18 1 1', cake: '18 18 1 1', cheese: '19 18 1 1', cherries: '20 18 1 1', chestnut: '21 18 1 1', chili: '22 18 1 1', clam_brown: '23 18 1 1', claw: '0 19 1 1', coal: '1 19 1 1', coconut: '2 19 1 1', conch: '3 19 1 1', copper: '4 19 1 1', beetlewing: '5 19 1 1', cruet_amber: '6 19 1 1', cruet_dark: '7 19 1 1', cruet_gold: '8 19 1 1', cruet_green: '9 19 1 1', cruet_yellow: '10 19 1 1', curry: '11 19 1 1', dates: '12 19 1 1', drop: '13 19 1 1', drop_mud: '14 19 1 1', earfungus: '15 19 1 1', earfungus_white: '16 19 1 1', egg_blue: '17 19 1 1', fig: '18 19 1 1', fillet: '19 19 1 1', fillet_dark: '20 19 1 1', fillet_white: '21 19 1 1', fishhead: '22 19 1 1', flask: '23 19 1 1', flask_green: '0 20 1 1', flower: '1 20 1 1', flower_red: '2 20 1 1', frog: '3 20 1 1', funnel: '4 20 1 1', gear: '5 20 1 1', ginger: '6 20 1 1', greens: '7 20 1 1', greens_old: '8 20 1 1', heart: '9 20 1 1', honey: '10 20 1 1', jar_amber: '11 20 1 1', jar_black: '12 20 1 1', jar_glass: '13 20 1 1', jar_green: '14 20 1 1', jar_miso: '15 20 1 1', jar_pink: '16 20 1 1', jar_purple: '17 20 1 1', jar_red: '18 20 1 1', jar_rust: '19 20 1 1', jar_tan: '20 20 1 1', jar_white: '21 20 1 1', jar_yellow: '22 20 1 1', jelly_acid: '23 20 1 1', kiwi: '0 21 1 1', lemon: '1 21 1 1', maple: '2 21 1 1', minnows: '3 21 1 1', morel: '4 21 1 1', moss: '5 21 1 1', mud: '6 21 1 1', mussel: '7 21 1 1', nails: '8 21 1 1', oilcan: '9 21 1 1', oilcan_yellow: '10 21 1 1', okra: '11 21 1 1', onion: '12 21 1 1', orange: '13 21 1 1', oyster: '14 21 1 1', paw: '15 21 1 1', peach: '16 21 1 1', peapod: '17 21 1 1', pear: '18 21 1 1', pepper: '19 21 1 1', pinenut: '20 21 1 1', plate_crystal: '21 21 1 1', plug: '22 21 1 1', plum: '23 21 1 1', potato: '0 22 1 1', powder_black: '1 22 1 1', powder_brown: '2 22 1 1', powder_cream: '3 22 1 1', powder_grey: '4 22 1 1', powder_paprika: '5 22 1 1', powder_pepper: '6 22 1 1', powder_red: '7 22 1 1', powder_rust: '8 22 1 1', powder_sand: '9 22 1 1', powder_star: '10 22 1 1', powder_white: '11 22 1 1', rice: '12 22 1 1', roe: '13 22 1 1', scallop: '14 22 1 1', seed: '15 22 1 1', shaker: '16 22 1 1', shaker_gold: '17 22 1 1', shaker_green: '18 22 1 1', shaker_grey: '19 22 1 1', shaker_roe: '20 22 1 1', shrimp: '21 22 1 1', shrimp_blue: '22 22 1 1', shrimp_dry: '23 22 1 1', shrimp_green: '0 23 1 1', shroom: '1 23 1 1', shroom_gold: '2 23 1 1', shroom_moon: '3 23 1 1', shroom_orange: '4 23 1 1', shroom_red: '5 23 1 1', shroom_white: '6 23 1 1', signal: '7 23 1 1', slime: '8 23 1 1', snail: '9 23 1 1', soup: '10 23 1 1', soup_gold: '11 23 1 1', spring: '12 23 1 1', sprout: '13 23 1 1', squidring: '14 23 1 1', starfish: '15 23 1 1', tea: '16 23 1 1', tin: '17 23 1 1', tin_open: '18 23 1 1', tin_red: '19 23 1 1', tin_white: '20 23 1 1', truffle_black: '21 23 1 1', truffle_white: '22 23 1 1', urchin: '23 23 1 1' };
  const D = global.RIFT_DATA, block = (w, h) => Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)]);
  D.PACK = { sheet: SHEET, places: Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [k, v.split(' ').map(Number)])), goods: {} };
  for (const row of PICTURE_OF.split(',')) {
    const [id, names, size] = row.trim().split(/\s+/); if (!id) continue; const [pic, plate = pic] = names.split('=');
    if (!ITEMS[id]) { D.PACK.goods[id] = pic; continue; }
    const [, , w, h] = D.PACK.places[pic] || [0, 0, 1, 1];
    Object.assign(ITEMS[id], { pic, plate, shape: size ? block(+size, +size) : block(w, h) });
  }
  // The box shows the picture of the original (art/rare.webp, set in with tools/pack/add.py); on a plate each has its own cut one (plating-data.js, by its id).
  for (const [id, pic] of [['c_carrot', 'carrot_song'], ['c_moonfish', 'fish_moon'], ['c_dino_egg', 'egg_scarf']]) { const [, , w, h] = D.PACK.places[pic]; Object.assign(ITEMS[id], { pic, plate: pic, shape: block(w, h) }); }
})(typeof window !== 'undefined' ? window : globalThis);
