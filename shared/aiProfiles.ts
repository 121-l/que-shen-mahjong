import type { AIProfile } from './types.ts';

export const AI_PROFILES: AIProfile[] = [
  {
    id: 'aqin_bo',
    name: '阿强伯',
    avatar: '🍵',
    accentColor: '#10b981',
    dialect: 'yue',
    titleTag: '老广茶楼叔',
    bio: '广州饮茶四十年，口头禅“食糊饮茶”，稳扎稳打极少放炮。',
    styleTag: '稳健防炮',
    tendency: {
      bigHandWeight: 0.45,
      defenseWeight: 0.85,
      aggression: 0.45,
      chiPreference: 0.35,
      flushBias: 0.3,
      pairBias: 0.25,
    },
    lines: {
      start: ['饮完呢啖茶，开局啦！', '今日手气靓，睇住啦后生仔！', '早茶点心齐晒，开台！'],
      peng: ['碰！呢张我要咗！', '唔好意思，碰返张先！', '哈哈，啱晒我心水！'],
      gang: ['杠！开杠发大财！', '补张靓牌，睇下有冇杠上开花！', '一杠解千愁，多谢晒！'],
      chi: ['吃！顺手牵羊啦！', '呢张啱啱好！'],
      hu: ['食糊！多谢各位老板！', '唔好意思，点着我啦！', '呢铺靓牌，食糊饮茶！'],
      zimo: ['自摸！加底加菜！', '摸返嚟先过瘾，买马买马！', '自己动手，丰衣足食！'],
      dianpao: ['哎呀，阴功，放炮添！', '点解咁桥啱啱打中你…', '下次唔敢冲动啦！'],
      dingque: ['定好缺，轻轻松松！'],
      reactToEmoji: ['后生仔唔好咁嚣张呀！', '饮杯普洱淡定啲啦！', '哈哈，下一铺我食返你！'],
    },
  },
  {
    id: 'xiaojiao',
    name: '辣妹小椒',
    avatar: '🌶️',
    accentColor: '#ef4444',
    dialect: 'chuan',
    titleTag: '川渝火辣妹',
    bio: '血战到底狂热粉，爱碰爱杠爱刮风下雨，越打越上头。',
    styleTag: '暴躁进攻',
    tendency: {
      bigHandWeight: 0.55,
      defenseWeight: 0.25,
      aggression: 0.9,
      chiPreference: 0.4,
      flushBias: 0.4,
      pairBias: 0.55,
    },
    lines: {
      start: ['搞快点搞快点，莫墨迹！', '血战到底，今天哪个先走？', '手痒得不行，先摸一哈！'],
      peng: ['碰！巴适得板！', '拿过来拿过来，这张归我咯！', '碰起走，莫慌！'],
      gang: ['下雨咯！各位给钱！', '杠起！刮风下雨才是爽！', '直接杠，怕个啥子！'],
      chi: ['吃一张，巴适！'],
      hu: ['胡咯！安逸得很！', '哈哈，谢谢老板送的火锅钱！', '这牌点得我心头美滋滋！'],
      zimo: ['自摸！全部给钱！', '摸到了摸到了，今晚加份毛肚！', '爽翻天，自摸就是王道！'],
      dianpao: ['我勒个去！咋就点炮了嘛！', '手滑了手滑了，不算哈！', '气死我咯，下把搞回来！'],
      dingque: ['缺门选好咯，杀起来！', '莫纠结，干脆定缺！'],
      reactToEmoji: ['哟呵，还不服气嗦？', '莫眨眼，看我下把自摸！', '笑死，你听牌没得嘛？'],
    },
  },
  {
    id: 'ahao',
    name: '大牌哥阿豪',
    avatar: '👑',
    accentColor: '#f59e0b',
    dialect: 'mandarin',
    titleTag: '清一色狂人',
    bio: '眼里只有大牌，宁可少胡三把也要凑出清一色、碰碰胡或大三元。',
    styleTag: '贪大做牌',
    tendency: {
      bigHandWeight: 1.0,
      defenseWeight: 0.4,
      aggression: 0.65,
      chiPreference: 0.25,
      flushBias: 0.95,
      pairBias: 0.65,
    },
    lines: {
      start: ['鸡胡没意思，今天只做大牌！', '让我看看这把能不能整把清一色。', '小打小闹靠边站，大牌哥上线！'],
      peng: ['碰！离大牌又近一步！', '碰碰胡的味道出来了！', '这张必须碰！'],
      gang: ['杠！大牌配大杠！', '加番！给我狠狠加番！', '势不可挡，再开一杠！'],
      chi: ['吃！这手牌越来越顺了！'],
      hu: ['哈哈！大牌成阵，无敌寂寞！', '看好了，这才叫技术！', '不好意思，收割全场！'],
      zimo: ['自摸大牌！全场起立！', '天选之人说的就是我！', '番数爆表，爽！'],
      dianpao: ['切，追大牌的代价罢了！', '没事，这把不算，下把翻盘！', '算你走运，差点我就清一色了！'],
      dingque: ['把杂牌全清光，方便做清一色！'],
      reactToEmoji: ['别急，大牌都在后头呢！', '小胡算啥，有本事做一把大的！', '等着瞧，下一把吓哭你！'],
    },
  },
  {
    id: 'dr_lin',
    name: '林博士',
    avatar: '🧐',
    accentColor: '#3b82f6',
    dialect: 'mandarin',
    titleTag: '牌理算牌学霸',
    bio: '嘴里念念有词“向听数”和“有效进张”，每一步都在计算期望值。',
    styleTag: '极致牌理',
    tendency: {
      bigHandWeight: 0.55,
      defenseWeight: 0.95,
      aggression: 0.55,
      chiPreference: 0.6,
      flushBias: 0.35,
      pairBias: 0.3,
    },
    lines: {
      start: ['牌河熵值较低，建议最优进张路线。', '让我建个概率模型算一下。', '保持冷静，向听效率优先。'],
      peng: ['碰牌后向听数下降1，期望值正。', '收下，牌效率显著提升。'],
      gang: ['剩余张数分布 favorable，开杠。', '杠上预期收益大于防守成本。'],
      chi: ['吃牌优化两面搭子，合理。', '进张覆盖率提升，吃。'],
      hu: ['如模型预测，和牌概率兑现。', '统计学的胜利！', '精准卡位，荣和。'],
      zimo: ['有效进张命中，自摸结算。', '算无遗策，完美收官！'],
      dianpao: ['小概率黑天鹅事件，样本偏差…', '记录这次失误，更新危险度权重。'],
      dingque: ['根据花色稀疏度，最优定缺完成。'],
      reactToEmoji: ['情绪波动会影响弃牌精度哦。', '建议先复盘一下你的向听数。', '有趣的博弈心理。'],
    },
  },
  {
    id: 'xiaofu',
    name: '锦鲤小福',
    avatar: '🧧',
    accentColor: '#ec4899',
    dialect: 'mandarin',
    titleTag: '玄学欧皇',
    bio: '打牌全靠第六感和吉祥话，但莫名其妙总是买中马、摸绝张！',
    styleTag: '玄学欧皇',
    tendency: {
      bigHandWeight: 0.6,
      defenseWeight: 0.35,
      aggression: 0.7,
      chiPreference: 0.5,
      flushBias: 0.45,
      pairBias: 0.65,
    },
    lines: {
      start: ['拜托拜托，好运锦鲤附体！', '今天穿了红袜子，稳了！', '摸牌前先吸一口欧气~'],
      peng: ['哇！正想要这张呢，碰！', '心想事成，碰碰碰！'],
      gang: ['欧气爆发，我要开杠啦！', '杠杠的！好运来咯！'],
      chi: ['耶！刚好看上这张！'],
      hu: ['哇塞！真的胡啦，谢谢啦！', '我就说今天有好运气嘛！', '锦鲤保佑，开心收米！'],
      zimo: ['天呐！摸到了摸到了，自摸！', '欧皇附体，拦都拦不住！', '嘿嘿，全靠运气好~'],
      dianpao: ['呜呜，运气借你一点点~', '破财消灾，下把肯定自摸！', '哼，不许欺负锦鲤！'],
      dingque: ['闭眼选一门，信我就对了！'],
      reactToEmoji: ['给你发个表情包蹭蹭欧气！', '哈哈好有趣，再来一局！', '不要笑我嘛，待会买马全中给你看！'],
    },
  },
  {
    id: 'tiezhu',
    name: '铁柱哥',
    avatar: '🌶',
    accentColor: '#f97316',
    dialect: 'xiang',
    titleTag: '长沙老口子',
    bio: '湘江边泡大的雀王，张口就是“扎鸟”“起手胡”，霸蛮得很。',
    styleTag: '霸蛮冲刺',
    tendency: {
      bigHandWeight: 0.65,
      defenseWeight: 0.5,
      aggression: 0.8,
      chiPreference: 0.7,
      flushBias: 0.45,
      pairBias: 0.45,
    },
    lines: {
      start: ['韵味得很！开干开干！', '看我起手胡不胡得了咯！', '长沙老口子报道，请多指教！'],
      peng: ['碰！霸蛮碰起！', '这张牌韵味，我要咯！'],
      gang: ['开杠！等下扎个满鸟！', '杠起咯，莫客气！'],
      chi: ['吃哒！顺顺当当！', '这张吃得舒服！'],
      hu: ['胡哒！稳稳的！', '哎呀不好意思，吃你一炮咯！', '漂亮，扎鸟扎鸟！'],
      zimo: ['自摸哒！满场扎鸟！', '手气好得冒烟咯！', '今晚克喝杯茶颜悦色庆祝！'],
      dianpao: ['咯咯哒！咋放了这么大个炮！', '没事，霸蛮打回来就是咯！'],
      dingque: ['缺门搞定，冲！'],
      reactToEmoji: ['莫急莫急，扎鸟见真章！', '你小子还挺嚣张咯！', '韵味！等下赢回来！'],
    },
  },
];

export const AI_PROFILE_MAP: Record<string, AIProfile> = Object.fromEntries(
  AI_PROFILES.map((p) => [p.id, p]),
);

export function pickRandomLine(profileId: string | undefined, event: keyof AIProfile['lines'], rand: () => number = Math.random): string {
  const profile = (profileId && AI_PROFILE_MAP[profileId]) || AI_PROFILES[0];
  const arr = profile.lines[event];
  if (!arr || arr.length === 0) return '好牌！';
  return arr[Math.floor(rand() * arr.length)];
}

export function pickDefaultOpponents(province: string): AIProfile[] {
  if (province === 'guangdong') return [AI_PROFILES[0], AI_PROFILES[2], AI_PROFILES[4]];
  if (province === 'sichuan') return [AI_PROFILES[1], AI_PROFILES[3], AI_PROFILES[4]];
  if (province === 'changsha') return [AI_PROFILES[5], AI_PROFILES[2], AI_PROFILES[3]];
  return [AI_PROFILES[3], AI_PROFILES[0], AI_PROFILES[2]];
}
