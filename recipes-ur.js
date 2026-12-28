var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Keep the original 32 IDs stable for existing saves.
(function (global) {
  const UR = [
    // ---- 高可食・旧世奢华系 (8) ----
    {
      id: 'ur_01', name: _t('【UR】旧世星辰和牛塔塔'), steps: 6, reqLevel: 3,
      utensils: [_t('温控烘烤机'), _t('研钵搅拌器')],
      materials: { pure_wagyu: 1, ruin_truffle: 1, z_caviar_salt: 1, z_saffron_oil: 1 },
      vesselId: 'j_crystal_dish', vesselName: _t('水晶棱镜碟'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('零污染纯血和牛配白松露与藏红花金油，末日天花板级美味。')
    },
    {
      id: 'ur_02', name: _t('【UR】极地白银鲑配鱼子酱'), steps: 5, reqLevel: 2,
      utensils: [_t('旧时代冰柜'), _t('破铁煎板')],
      materials: { pure_salmon: 1, amber_caviar: 1, z_lemon_juice: 1, z_herb_salt: 1 },
      vesselId: 'porcelain_plate', vesselName: _t('缺角白瓷盘'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('冰镇后轻煎表皮，鱼子爆浆瞬间令人落泪。')
    },
    {
      id: 'ur_03', rare: true, name: _t('【UR】黄金松茸十全清汤'), steps: 7, reqLevel: 3,
      utensils: [_t('拼装煮锅')],
      materials: { golden_matsutake: 1, z_pure_broth: 1, p_gold_bamboo: 1, pure_sea_salt: 1 },
      vesselId: 'j_silver_bowl', vesselName: _t('旧世银汤碗'), isLiquid: true, edibleStars: 6, darkStars: 0,
      desc: _t('一口下去仿佛回到崩塌前的冬夜暖屋。')
    },
    {
      id: 'ur_04', rare: true, name: _t('【UR】波士顿水晶龙虾烩'), steps: 6, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('温控烘烤机')],
      materials: { s_pure_lobster: 1, z_butter_cream: 1, z_truffle_salt: 1, p_saffron_bud: 1 },
      vesselId: 'j_gold_platter', vesselName: _t('镀金宴会大盘'), isLiquid: true, edibleStars: 6, darkStars: 0,
      desc: _t('镀金大盘盛装的纯净龙虾，废土贵族的终极幻想。')
    },
    {
      id: 'ur_05', name: _t('【UR】双黄巨蛋舒芙蕾'), steps: 6, reqLevel: 3,
      utensils: [_t('研钵搅拌器'), _t('温控烘烤机')],
      materials: { phoenix_egg: 1, stardust_sugar: 1, z_coco_milk: 1, z_vanilla_bean: 1 },
      vesselId: 'porcelain_plate', vesselName: _t('缺角白瓷盘'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('蓬松如云的奇迹甜点，毫无辐射杂质。')
    },
    {
      id: 'ur_06', name: _t('【UR】黑松露雪花肋眼'), steps: 5, reqLevel: 2,
      utensils: [_t('破铁煎板')],
      materials: { m_frost_ribeye: 1, p_black_truffle: 1, z_red_wine: 1, pure_sea_salt: 1 },
      vesselId: 'j_stone_slab', vesselName: _t('黑曜石板'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('黑曜石板余温滋滋作响，肉汁与酒香完美交融。')
    },
    {
      id: 'ur_07', name: _t('【UR】蔷薇蜜露水蜜桃冰'), steps: 4, reqLevel: 2,
      utensils: [_t('旧时代冰柜')],
      materials: { p_peach_pure: 1, z_rose_syrup: 1, z_maple_drop: 1 },
      vesselId: 'j_crystal_dish', vesselName: _t('水晶棱镜碟'), isLiquid: true, edibleStars: 5, darkStars: 0,
      desc: _t('冰晶闪烁的纯净果露，夏日绿洲级享受。')
    },
    {
      id: 'ur_08', name: _t('【UR】伊比利亚雪灵芝煲'), steps: 7, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('腌渍陶罐')],
      materials: { m_pure_ham: 1, p_ice_mushroom: 1, z_pure_broth: 1 },
      vesselId: 'cracked_pot', vesselName: _t('裂纹砂锅'), isLiquid: true, edibleStars: 5, darkStars: 0,
      desc: _t('火腿咸鲜吊出雪灵芝清雅甘甜。')
    },

    // ---- 危险美食・高可食高暗黑双修系 (8) ----
    {
      id: 'ur_09', name: _t('【UR】剧毒刺河豚刺身拼'), steps: 7, reqLevel: 3,
      utensils: [_t('旧时代冰柜'), _t('腌渍陶罐')],
      materials: { s_puffer: 1, p_wasabi_root: 1, old_soy: 1, z_caviar_salt: 1 },
      vesselId: 'j_stone_slab', vesselName: _t('黑曜石板'), isLiquid: false, edibleStars: 4, darkStars: 4,
      desc: _t('舌尖微微发麻的致命极鲜，暗黑客与老饕都疯狂。')
    },
    {
      id: 'ur_10', name: _t('【UR】荧光孢子黑蒜牛肝'), steps: 5, reqLevel: 2,
      utensils: [_t('废土油炸桶'), _t('破铁煎板')],
      materials: { glow_spore_cap: 1, m_frost_liver: 1, black_garlic: 1, z_rad_pepper: 1 },
      vesselId: 'j_steel_tray', vesselName: _t('军用不锈钢餐盘'), isLiquid: false, edibleStars: 4, darkStars: 3,
      desc: _t('吃下去会看见微弱紫光，但香得让人停不下筷子。')
    },
    {
      id: 'ur_11', name: _t('【UR】亚龙尾配魔鬼辣骨髓'), steps: 8, reqLevel: 4,
      utensils: [_t('原始火把'), _t('温控烘烤机')],
      materials: { m_dragon_tail: 1, m_titan_marrow: 1, z_ghost_chili: 1, z_cumin_seed: 1 },
      vesselId: 'beast_pelvis', vesselName: _t('巨兽骨盆皿'), isLiquid: false, edibleStars: 4, darkStars: 3,
      desc: _t('火把直烤锁住龙肉汁水，骨髓滚烫火辣。')
    },
    {
      id: 'ur_12', name: _t('【UR】奇美拉深渊血汤'), steps: 6, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('腌渍陶罐')],
      materials: { m_chimera_chop: 1, monster_broth: 1, m_blood_sausage: 1, rad_chili: 1 },
      vesselId: 'rust_helmet', vesselName: _t('生锈钢盔'), isLiquid: true, edibleStars: 3, darkStars: 4,
      desc: _t('倒扣军用钢盔盛装的滚烫红汤，战地传说。')
    },
    {
      id: 'ur_13', name: _t('【UR】酸液水母琉璃冷面'), steps: 5, reqLevel: 2,
      utensils: [_t('旧时代冰柜'), _t('研钵搅拌器')],
      materials: { s_moon_jelly: 1, acid_jelly: 1, z_toxic_lime: 1, p_wasabi_root: 1 },
      vesselId: 'j_glass_jar', vesselName: _t('缺盖玻璃罐'), isLiquid: true, edibleStars: 3, darkStars: 3,
      desc: _t('冰凉爽脆却带着微弱酸蚀感。')
    },
    {
      id: 'ur_14', name: _t('【UR】火鸟翼蜂蜜焦糖烤'), steps: 6, reqLevel: 3,
      utensils: [_t('原始火把'), _t('温控烘烤机')],
      materials: { m_phoenix_wing: 1, wild_honey: 1, nectar_glaze: 1, z_ghost_chili: 1 },
      vesselId: 'j_coal_shovel', vesselName: _t('断柄铁煤铲'), isLiquid: false, edibleStars: 4, darkStars: 2,
      desc: _t('用铁煤铲端上桌的炙热蜜汁烤翅！')
    },
    {
      id: 'ur_15', name: _t('【UR】结晶帝王蟹蒜香油淋'), steps: 5, reqLevel: 2,
      utensils: [_t('废土油炸桶'), _t('拼装煮锅')],
      materials: { crystal_crab: 1, z_garlic_powder: 1, z_chili_oil: 1, rice_wine: 1 },
      vesselId: 'pot_bottom', vesselName: _t('破铁锅底'), isLiquid: true, edibleStars: 4, darkStars: 2,
      desc: _t('连壳都晶莹酥脆的豪横硬菜。')
    },
    {
      id: 'ur_16', name: _t('【UR】泰坦骨髓松露烩饭'), steps: 6, reqLevel: 3,
      utensils: [_t('拼装煮锅')],
      materials: { p_moss_rice: 1, m_titan_marrow: 1, truffle_oil: 1, cheese_dust: 1 },
      vesselId: 'j_iron_kettle', vesselName: _t('铸铁老茶壶'), isLiquid: true, edibleStars: 4, darkStars: 1,
      desc: _t('每一粒黑糯米都裹满金黄骨髓与松露香。')
    },

    // ---- 终极暗黑・高毒奇观系 (10，暗黑客狂喜！) ----
    {
      id: 'ur_17', name: _t('【UR】机油酥炸千年老皮靴'), steps: 5, reqLevel: 2,
      utensils: [_t('废土油炸桶'), _t('原始火把')],
      materials: { rotten_boot: 1, waste_oil: 1, rust_powder: 1, z_motor_grease: 1 },
      vesselId: 'j_hubcap', vesselName: _t('生锈轮毂盖'), isLiquid: false, edibleStars: 1, darkStars: 5,
      desc: _t('外酥里韧的废土传奇，普通人吃一口进医院，暗黑老饕付五倍！')
    },
    {
      id: 'ur_18', name: _t('【UR】漏液电池酸雨浓汤'), steps: 4, reqLevel: 2,
      utensils: [_t('拼装煮锅')],
      materials: { old_battery: 1, j_battery_dead: 1, acid_rain: 1, z_boiler_rust: 1 },
      vesselId: 'j_mask_shell', vesselName: _t('防毒面具壳'), isLiquid: true, edibleStars: 0, darkStars: 5,
      desc: _t('闪烁蓝绿色电火花的浓稠液体，剧毒鉴赏家的挚爱。')
    },
    {
      id: 'ur_19', name: _t('【UR】碎玻璃铁钉脆饼'), steps: 5, reqLevel: 2,
      utensils: [_t('废土油炸桶'), _t('研钵搅拌器')],
      materials: { broken_glass: 1, rust_nail: 1, z_chalk_dust: 1, waste_oil: 1 },
      vesselId: 'oil_drum_lid', vesselName: _t('油桶铁圆盖'), isLiquid: false, edibleStars: 0, darkStars: 5,
      desc: _t('咬下去火花四溅的终极硬核点心。')
    },
    {
      id: 'ur_20', name: _t('【UR】焦黑轮胎皮卤双臭'), steps: 6, reqLevel: 3,
      utensils: [_t('腌渍陶罐'), _t('拼装煮锅')],
      materials: { rubber_tire: 1, rotten_beef: 1, rad_fish: 1, z_fish_sauce_bad: 1 },
      vesselId: 'rotten_boot', vesselName: _t('烂靴子'), isLiquid: true, edibleStars: 1, darkStars: 5,
      desc: _t('烂靴子盛装的双倍腐臭卤味，方圆三里鸦雀无声。')
    },
    {
      id: 'ur_21', name: _t('【UR】电路板烩辐射泥汤'), steps: 4, reqLevel: 2,
      utensils: [_t('拼装煮锅')],
      materials: { j_circuit_board: 1, wet_mud: 1, z_dirty_water: 1, rust_brine: 1 },
      vesselId: 'plastic_bottle', vesselName: _t('切半塑料瓶'), isLiquid: true, edibleStars: 0, darkStars: 5,
      desc: _t('硅晶与重金属交织的电子浓汤。')
    },
    {
      id: 'ur_22', retired: true, name: _t('【UR】黑煤灰裹牛皮革卷'), steps: 4, reqLevel: 2,
      utensils: [_t('原始火把'), _t('徒手处理')],
      materials: { tough_leather: 1, z_smoke_soot: 1, z_motor_grease: 1, coal_ash: 1 },
      vesselId: 'guitar_case', vesselName: _t('残旧吉他箱'), isLiquid: false, edibleStars: 1, darkStars: 4,
      desc: _t('吉他箱端出的漆黑皮卷，看着像艺术品。')
    },
    {
      id: 'ur_23', name: _t('【UR】巨蟑虫饼夹生锈铁板'), steps: 5, reqLevel: 2,
      utensils: [_t('破铁煎板'), _t('原始火把')],
      materials: { roach_skewer: 1, m_maggot_cake: 1, rust_powder: 1, z_ghost_chili: 1 },
      vesselId: 'j_brick', vesselName: _t('红砖半块'), isLiquid: false, edibleStars: 2, darkStars: 4,
      desc: _t('铺在半块红砖上的蛋白暴击三明治。')
    },
    {
      id: 'ur_24', name: _t('【UR】毒雾河豚内脏冻'), steps: 6, reqLevel: 3,
      utensils: [_t('旧时代冰柜'), _t('研钵搅拌器')],
      materials: { s_puffer: 1, sludge_liver: 1, m_slime_meat: 1, z_toxic_lime: 1 },
      vesselId: 'j_glass_tube', vesselName: _t('实验室玻璃管'), isLiquid: true, edibleStars: 1, darkStars: 5,
      desc: _t('装在玻璃试管里的翡翠色剧毒果冻。')
    },
    {
      id: 'ur_25', retired: true, name: _t('【UR】湿纸板红烧烂肉'), steps: 4, reqLevel: 2,
      utensils: [_t('拼装煮锅')],
      materials: { cardboard_box: 1, rotten_beef: 1, vinegar_dregs: 1, ash_salt: 1 },
      vesselId: 'tin_lunchbox', vesselName: _t('瘪掉铁饭盒'), isLiquid: true, edibleStars: 1, darkStars: 4,
      desc: _t('以假乱真的废墟纸板肉，吸满了酸醋汁。')
    },
    {
      id: 'ur_26', name: _t('【UR】海星藤壶铁砂大杂烩'), steps: 5, reqLevel: 2,
      utensils: [_t('废土油炸桶')],
      materials: { s_starfish: 1, s_barnacle: 1, m_duck_gizzard: 1, z_boiler_rust: 1 },
      vesselId: 'j_rust_bucket', vesselName: _t('漏底铁水桶'), isLiquid: false, edibleStars: 1, darkStars: 4,
      desc: _t('嘎吱作响的硬壳海鲜桶，牙口不好别点。')
    },

    // ---- 奇幻异星・末日创意风味系 (6) ----
    {
      id: 'ur_27', name: _t('【UR】奇异鹿香绒菇菌皇汤'), steps: 6, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('温控烘烤机')],
      materials: { deer_mushroom: 1, p_morel: 1, p_cloud_ear: 1, monster_broth: 1 },
      vesselId: 'broken_kettle', vesselName: _t('缺口铝水壶'), isLiquid: true, edibleStars: 4, darkStars: 1,
      desc: _t('菌香浓郁到能穿透防毒面具。')
    },
    {
      id: 'ur_28', name: _t('【UR】芭蕉叶泥裹烤异兽肉'), steps: 5, reqLevel: 2,
      utensils: [_t('原始火把'), _t('徒手处理')],
      materials: { monster_loin: 1, banana_leaf: 1, wet_mud: 1, z_cumin_seed: 1 },
      vesselId: 'j_lotus_leaf', vesselName: _t('干枯大荷叶'), isLiquid: false, edibleStars: 4, darkStars: 2,
      desc: _t('废土版叫花鸡！敲开泥壳瞬间肉香炸裂。')
    },
    {
      id: 'ur_29', name: _t('【UR】琉璃盲虾配山葵冰露'), steps: 5, reqLevel: 2,
      utensils: [_t('旧时代冰柜')],
      materials: { glass_prawn: 1, wasabi_paste: 1, z_sake_lees: 1, p_snow_pear: 1 },
      vesselId: 'j_coconut_shell', vesselName: _t('半个干椰壳'), isLiquid: true, edibleStars: 4, darkStars: 1,
      desc: _t('小巧椰壳里的清冽鲜虾冷盘。')
    },
    {
      id: 'ur_30', rare: true, name: _t('【UR】千年参鸡腿暖胃煲'), steps: 7, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('腌渍陶罐')],
      materials: { p_ginseng: 1, m_duck_confit: 1, p_red_dates: 1, z_pure_broth: 1 },
      vesselId: 'cracked_pot', vesselName: _t('裂纹砂锅'), isLiquid: true, edibleStars: 6, darkStars: 0,
      desc: _t('一口下去辐射值都感觉降了一半的药膳汤。')
    },
    {
      id: 'ur_31', name: _t('【UR】星尘草莓千层冰糕'), steps: 6, reqLevel: 3,
      utensils: [_t('旧时代冰柜'), _t('研钵搅拌器')],
      materials: { star_berry: 1, p_cherry_pure: 1, stardust_sugar: 1, z_butter_cream: 1 },
      vesselId: 'j_brass_tray', vesselName: _t('铜制天平托盘'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('仿佛星河凝结而成的甜点杰作。')
    },
    {
      id: 'ur_32', name: _t('【UR】渊海利维坦辣味翅汤'), steps: 8, reqLevel: 4,
      utensils: [_t('拼装煮锅'), _t('腌渍陶罐'), _t('温控烘烤机')],
      materials: { s_leviathan_fin: 1, s_abyss_pearl: 1, z_pure_broth: 1, z_ghost_chili: 1 },
      vesselId: 'beast_pelvis', vesselName: _t('巨兽骨盆皿'), isLiquid: true, edibleStars: 4, darkStars: 2,
      desc: _t('8 步工序铸就的终极海味，满座皆惊。')
    }
  ];

  const D = global.RIFT_DATA;
  const rare = ['rift_steak', 'nebula_eel', 'moon_bloom'];
  for (const [i, recipe] of UR.entries()) {
    recipe.tier = 5;
    recipe.name = recipe.name.replace(_t('【UR】'), '').trim();
    const main = rare[i % 3];
    recipe.materials[main] = 2;
  }

  // Each row pairs a main ingredient with a different garnish or seasoning.
  const collections = [
    [6, 'canned_spam crow_wing oil_clam', 'smog_onion salt_kelp'],
    [10, 'jerky_beef boar_belly glow_shrimp neon_eel mud_frog', 'ash_bamboo ember_pepper'],
    [14, 'mutant_wagyu cyber_bacon frost_venison crystal_crab glass_prawn abyss_scallop mutant_squid', 'velvet_ear old_soy'],
    [20, 'pure_wagyu phoenix_egg pure_salmon glacier_uni m_sky_pigeon', 'ruin_truffle golden_matsutake pure_sea_salt p_gold_bamboo'],
    [26, 'ember_heart sunfin lava_cap', 'ruin_truffle golden_matsutake pure_sea_salt p_gold_bamboo amber_caviar p_saffron_bud stardust_sugar nectar_glaze phoenix_egg']
  ];
  const methods = [
    [_t('煎板双拼'), _t('破铁煎板'), 'rust_plate'],
    [_t('营火炖盅'), _t('拼装煮锅'), 'cracked_bowl'],
    [_t('烟熏拼盘'), _t('铁皮烟熏箱'), 'porcelain_plate'],
    [_t('清蒸小碟'), _t('多层铝蒸笼'), 'j_crystal_dish'],
    [_t('窑烤盛宴'), _t('耐火砖窑炉'), 'j_silver_bowl']
  ];
  collections.forEach(([count, mains, sides], tier) => {
    const a = mains.split(' '), b = sides.split(' ');
    for (let i = 0; i < count; i++) {
      const main = a[i % a.length], side = b[Math.floor(i / a.length)];
      const [method, tool, vesselId] = methods[(i + tier) % Math.min(5, tier + 2)];
      const first = D.ITEMS[main].name, second = D.ITEMS[side].name;
      UR.push({
        id: 'ur_' + String(UR.length + 1), tier, name: _t`${second}配${first}·${method}`,
        steps: tier + 2, reqLevel: 1 + Math.floor(tier / 2), utensils: [tool],
        materials: { [main]: tier >= 3 ? 2 : 1, [side]: 1 },
        vesselId, vesselName: D.ITEMS[vesselId].name, isLiquid: tool === methods[1][1],
        edibleStars: tier + 1, darkStars: 0, desc: _t`用${tool}烹制${first}，以${second}佐味。`
      });
    }
  });
  // Ultra-rare (D.RARES): never drawn like the others, and not taught in other diners.
  UR.push({ id: 'ur_cake', rare: true, tier: 5, name: _t('【UR】末日前最后一块蛋糕'), steps: 7, reqLevel: 3, utensils: [_t('研钵搅拌器'), _t('温控烘烤机')],
    materials: { phoenix_egg: 2, stardust_sugar: 1, z_butter_cream: 2, z_vanilla_bean: 1 }, vesselId: 'porcelain_plate', vesselName: _t('缺角白瓷盘'), isLiquid: false, edibleStars: 6, darkStars: 0,
    desc: _t('蜡烛还没有吹。没有人知道那天是谁的生日，所以每个人都可以许愿。') },
  // Plain food, two steps, the lowest cooking level, a fair price for what is in it: that is what makes it special (owner, 2026-12-28).
  { id: 'ur_rice', rare: true, tier: 5, name: _t('【UR】妈妈的蛋炒饭'), steps: 2, reqLevel: 1, utensils: [_t('破铁煎板')],
    materials: { p_moss_rice: 1, m_crystal_egg: 1, z_onion_oil: 1, z_sand_salt: 1 }, vesselId: 'cracked_bowl', vesselName: D.ITEMS.cracked_bowl.name, isLiquid: false, edibleStars: 6, darkStars: 0,
    desc: _t('材料很普通，火候也不难。可是谁来炒，都差一点点。只有这一份食谱没有差。') });
  D.UR_RECIPES = UR;
  // The collection: 108 recipes with the five ultra-rare ones (32 of tier 5). `retired` ones (ur_22, ur_25) keep their place in UR_RECIPES,
  // for the pictures of art/dishes.webp and for saves that learned them, but are not drawn, not in the codex and in no count.
  D.COLLECTION = UR.filter(r => !r.retired);
  // One roll per discovery. No duplicate recipes. Finished tiers leave the pool.
  const tierWeights = [44, 30, 14, 7, 3.5, 1.5];
  D.tasteRecipeChance = tier => D.EXPLORE_LEVELS[0].urRate * tierWeights[tier] / 100;
  D.drawRecipe = (unlocked, chance, random = Math.random) => {
    if (random() >= chance) return null;
    const known = new Set(unlocked);
    const pools = D.TIERS.map(t => UR.filter(r => r.tier === t.id && !r.rare && !r.retired && !known.has(r.id)));
    const weights = tierWeights.map((w, i) => pools[i].length ? w : 0);
    let n = random() * weights.reduce((sum, w) => sum + w, 0);
    for (const [i, w] of weights.entries()) {
      if (n < w) return pools[i][Math.floor(random() * pools[i].length)];
      n -= w;
    }
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
