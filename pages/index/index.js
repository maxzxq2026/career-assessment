// pages/index/index.js
// 按步骤懒加载架构：只加载当前步骤需要的数据

const STATE_KEY = 'career_assessment_state';
const THEME_KEY = 'career_assessment_theme';
const GUIDE_KEY = 'career_assessment_guide_closed';

// ========== 常量：Picker 选项 ==========
const SALARY_STRUCTURE = ['固定月薪', '底薪+提成', '计件制', '计时/小时工', '平台接单', '日结/周结', '年薪制', '不固定'];
const COMPANY_SIZE = ['不适用', '小微<50人', '中型500-500', '大型500-5000', '超大5000+', '不清楚'];
const INDUSTRY = ['互联网', '制造业', '建筑/装修', '物流/配送', '餐饮', '零售', '家政/护理', '安保', '教育', '医疗', '金融', '个体经营', '其他'];
const SOURCE_LEVELS = ['已确认', '面试了解', '网上查询', '完全猜测'];
const OCCUPATION_TYPE = ['公务员', '事业单位员工', '国企员工', '外企员工', '私企员工', '个体工商户', '灵活就业', '平台骑手/司机', '服务业员工', '制造业一线', '销售/业务', '其他'];
const EMPLOYMENT_TYPE = ['正式劳动合同', '劳务派遣', '外包', '小时工', '兼职', '平台接单', '个体经营', '无固定关系', '不清楚'];
const CITY_TYPE = ['一线城市', '新一线/强二线', '普通地级市', '县城/乡镇', '流动工作地', '不确定'];
const SOCIAL_SECURITY_TYPE = ['五险一金', '五险', '灵活就业社保医保', '城乡居民社保医保', '不交社会保险', '不清楚'];
const DISEASE_TYPE = ['无', '有'];
const DANGER_LEVEL = ['低', '中', '高', '很高'];
const INJURY_TYPE = ['没有', '轻微事故', '较严重事故', '多次发生'];
const INJURY_COMPANY = ['及时处理', '基本处理', '拖延处理', '拒绝处理'];

// ========== 全局状态（不在 data 中） ==========
let AppState = null;
let _saveTimer = null;

// ========== 辅助函数 ==========
function isPlainObject(v) {
  return Object.prototype.toString.call(v) === '[object Object]';
}

function deepMerge(target, source) {
  if (!isPlainObject(source)) return target;
  for (const k in source) {
    if (!Object.prototype.hasOwnProperty.call(source, k)) continue;
    const srcVal = source[k];
    if (Array.isArray(srcVal)) {
      target[k] = srcVal;
    } else if (isPlainObject(srcVal)) {
      if (!isPlainObject(target[k])) target[k] = {};
      deepMerge(target[k], srcVal);
    } else {
      target[k] = srcVal;
    }
  }
  return target;
}

function round1(num) {
  if (num === null || num === undefined || isNaN(num)) return;
  return Math.round(Number(num) * 10) / 10;
}

function indexOfText(arr, text) {
  if (!text) return 0;
  const i = arr.indexOf(text);
  return i >= 0 ? i : 0;
}

function getScoreLabel(score) {
  const s = Number(score);
  if (isNaN(s)) return { text: '未知', type: 'default' };
  if (s <= 39) return { text: '风险较高', type: 'danger' };
  if (s <= 59) return { text: '一般水平', type: 'warning' };
  if (s <= 79) return { text: '良好', type: 'primary' };
  return { text: '优秀', type: 'success' };
}

function getScoreColorHex(score) {
  const s = Number(score);
  if (isNaN(s)) return '#666666';
  if (s <= 39) return '#d92d20';
  if (s <= 59) return '#f79009';
  if (s <= 79) return '#0075de';
  return '#12b76a';
}

function getChoiceScore(item) {
  if (!item) return 5;
  if (item.type === 'single' && item.selected !== null && item.options && item.options[item.selected]) {
    return Number(item.options[item.selected].score) || 5;
  }
  return 5;
}

function isBoardFullySelected(board) {
  if (!board || !board.items || !board.items.length) return false;
  for (let i = 0; i < board.items.length; i++) {
    const it = board.items[i];
    if (it.type === 'single' && (it.selected === null || it.selected === undefined)) return false;
  }
  return true;
}

function calcBoardAverage(board) {
  if (!board || !board.items || !board.items.length) return 5;
  let sum = 0, weightSum = 0;
  for (let i = 0; i < board.items.length; i++) {
    const it = board.items[i];
    if (it.type === 'single') {
      const w = Number(it.weight) || 0;
      sum += getChoiceScore(it) * w;
      weightSum += w;
    }
  }
  if (weightSum === 0) return 5;
  let avg = sum / weightSum;
  if (avg < 1) avg = 1;
  if (avg > 10) avg = 10;
  return avg;
}

function getRiskLevel(score) {
  const s = Number(score);
  if (isNaN(s)) return { text: '未知', color: '#666666' };
  if (s >= 80) return { text: '健康', color: '#12b76a' };
  if (s >= 60) return { text: '一般', color: '#0075de' };
  if (s >= 40) return { text: '警惕', color: '#f79009' };
  return { text: '高风险', color: '#d92d20' };
}

function getConclusion(total, mode) {
  const t = Number(total);
  const label = getScoreLabel(t);
  const isNew = mode === 'new_offer';
  let text = '';
  if (t >= 80) {
    text = isNew
      ? '这份新工作整体评估优秀,可以作为值得投入的选择,签约前注意确认口头承诺与合同条款一致。'
      : '当前工作整体评估优秀,可继续保持,在合适的时候考虑职业发展的下一步规划。';
  } else if (t >= 60) {
    text = isNew
      ? '这份新工作整体评估良好,可以考虑接受,建议在入职前重点确认你较为犹豫的几项。'
      : '当前工作整体评估一般,可以继续做,但建议你为自己做一个明确的备选方案或离开时间表。';
  } else if (t >= 40) {
    text = isNew
      ? '这份新工作有明显风险,建议你谨慎决定,不要因"先做着"的心态而忽略长期风险。'
      : '当前工作有较多问题需要关注,建议尽快制定理性的退出/改善计划,避免长期被动。';
  } else {
    text = isNew
      ? '这份新工作整体风险较高,建议你谨慎对待,不要轻易放弃现有缓冲去换风险更高的工作。'
      : '当前工作整体风险较高,建议认真考虑是否需要尽快寻找替代出路或寻求外部帮助。';
  }
  return label.text + '。' + text;
}

// ========== 步骤到 boardKey 的映射 ==========
function getWorkBoardKey(step) {
  const map = { 2: 'income', 3: 'insurance', 4: 'rest', 5: 'safety', 6: 'dignity', 7: 'development' };
  return map[step] || '';
}

// ========== 按需创建板块数据（懒加载） ==========

// 收入与到手钱
function createIncomeBoard() {
  return {
    weight: 0.22, title: '收入与到手钱', icon: '💰',
    desc: '评估实际到手收入的稳定性、合理性与兑现情况',
    items: [
      { type: 'single', selected: null, weight: 0.20, title: '公司承诺薪资和实际到手差距', options: [
        { label: '基本一致', score: 9 }, { label: '有一点差距', score: 7 },
        { label: '差距较大', score: 4 }, { label: '经常说不清或被扣', score: 2 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '实际到手收入是否够用', options: [
        { label: '比较宽裕', score: 9 }, { label: '基本够用', score: 7 },
        { label: '勉强够用', score: 4 }, { label: '明显不够', score: 2 }
      ] },
      { type: 'single', selected: null, weight: 0.12, title: '各类补贴/餐补/房补', options: [
        { label: '没有', score: 3 }, { label: '有,不多', score: 6 },
        { label: '补贴较足', score: 8 }, { label: '不清楚', score: 5 }
      ] },
      { type: 'single', selected: null, weight: 0.14, title: '奖金/提成兑现情况', options: [
        { label: '承诺兑现', score: 9 }, { label: '基本兑现', score: 7 },
        { label: '有时没有', score: 4 }, { label: '经常没有或不清', score: 2 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '工资发放稳定性', options: [
        { label: '按时发放', score: 9 }, { label: '基本稳定', score: 7 },
        { label: '偶尔拖几天', score: 4 }, { label: '经常拖或被扣', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.14, title: '与同类岗位本地平均水平相比', options: [
        { label: '较高', score: 9 }, { label: '差不多', score: 7 },
        { label: '偏低', score: 4 }, { label: '明显偏低', score: 2 }
      ] }
    ]
  };
}

// 社保与保障
function createInsuranceBoard() {
  return {
    weight: 0.18, title: '社保与保障', icon: '🛡️',
    desc: '评估劳动合同、社保与其它合法权益的完备程度',
    items: [
      { type: 'single', selected: null, weight: 0.20, title: '是否有正式劳动合同', options: [
        { label: '有', score: 9 }, { label: '有但条款不清', score: 6 },
        { label: '没有合同', score: 2 }, { label: '不清楚', score: 4 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '社保类型', options: [
        { label: '五险一金', score: 9 }, { label: '五险', score: 7 },
        { label: '灵活就业/居民社保', score: 4 }, { label: '没有社保', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.12, title: '是否有试用期', options: [
        { label: '没有试用期', score: 9 }, { label: '试用期正常', score: 7 },
        { label: '试用期过长', score: 3 }, { label: '试用期规则不清', score: 4 }
      ] },
      { type: 'single', selected: null, weight: 0.18, title: '是否有加班工资', options: [
        { label: '有且清晰', score: 9 }, { label: '有但不清晰', score: 6 },
        { label: '偶尔有', score: 3 }, { label: '没有', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '是否有工伤/意外保障', options: [
        { label: '有且完善', score: 9 }, { label: '有但不清晰', score: 6 },
        { label: '不确定', score: 4 }, { label: '没有', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '合同和工资记录是否清晰', options: [
        { label: '清晰完善', score: 9 }, { label: '基本齐全', score: 7 },
        { label: '部分有', score: 4 }, { label: '几乎没有', score: 1 }
      ] }
    ]
  };
}

// 工时与休息
function createRestBoard() {
  return {
    weight: 0.15, title: '工时与休息', icon: '🌿',
    desc: '评估工作时长、加班频率与通勤负担',
    items: [
      { type: 'single', selected: null, weight: 0.25, title: '每天实际工作小时数', options: [
        { label: '8小时以内', score: 9 }, { label: '8-10小时', score: 6 },
        { label: '10-12小时', score: 3 }, { label: '12小时以上', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.25, title: '每月实际休息天数', options: [
        { label: '8天以上', score: 9 }, { label: '6-7天', score: 7 },
        { label: '4-5天', score: 4 }, { label: '3天及以下', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '加班频率', options: [
        { label: '基本不加班', score: 9 }, { label: '偶尔加班', score: 6 },
        { label: '经常加班', score: 3 }, { label: '天天加班', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '是否有夜班/倒班', options: [
        { label: '没有', score: 9 }, { label: '偶尔有', score: 6 },
        { label: '经常有', score: 3 }, { label: '长期夜班', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '通勤时间', options: [
        { label: '30分钟以内', score: 9 }, { label: '30-60分钟', score: 7 },
        { label: '1-2小时', score: 4 }, { label: '2小时以上', score: 1 }
      ] }
    ]
  };
}

// 安全与健康
function createSafetyBoard() {
  return {
    weight: 0.13, title: '安全与健康', icon: '⛑️',
    desc: '评估工作危险度、工伤风险与长期健康影响',
    items: [
      { type: 'single', selected: null, weight: 0.25, title: '工作危险度', options: [
        { label: '很低', score: 9 }, { label: '一般', score: 7 },
        { label: '较高', score: 3 }, { label: '很高', score: 1 }, { label: '不清楚', score: 4 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '是否发生过工伤', options: [
        { label: '没有', score: 9 }, { label: '轻微事故', score: 6 },
        { label: '较严重事故', score: 3 }, { label: '多次发生', score: 1 }, { label: '不适用', score: 7 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '公司工伤处理态度', options: [
        { label: '及时处理', score: 9 }, { label: '基本处理', score: 6 },
        { label: '拖延处理', score: 3 }, { label: '拒绝处理', score: 1 }, { label: '不适用', score: 7 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '工作对身体的长期影响', options: [
        { label: '无影响', score: 9 }, { label: '有轻微影响', score: 6 },
        { label: '影响较大', score: 3 }, { label: '严重影响', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '自身健康状况', options: [
        { label: '良好', score: 9 }, { label: '基本健康', score: 7 },
        { label: '有慢性病', score: 4 }, { label: '较严重', score: 2 }
      ] }
    ]
  };
}

// 管理与尊严
function createDignityBoard() {
  return {
    weight: 0.12, title: '管理与尊严', icon: '🤝',
    desc: '评估管理方式、公平感与基本工作尊严',
    items: [
      { type: 'single', selected: null, weight: 0.25, title: '管理方式是否尊重员工', options: [
        { label: '尊重', score: 9 }, { label: '基本正常', score: 7 },
        { label: '有时不尊重', score: 4 }, { label: '经常不尊重', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '是否存在拖欠/克扣工资', options: [
        { label: '没有', score: 9 }, { label: '偶尔有', score: 4 },
        { label: '经常有', score: 1 }, { label: '不清楚', score: 4 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '工作中是否有不合理罚款', options: [
        { label: '没有', score: 9 }, { label: '有但较少', score: 6 },
        { label: '经常有', score: 3 }, { label: '非常严重', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '是否能正常请假', options: [
        { label: '正常请假', score: 9 }, { label: '请假较难', score: 6 },
        { label: '基本请不到', score: 3 }, { label: '不允许请假', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '是否有同事之间的公平感', options: [
        { label: '基本公平', score: 9 }, { label: '有些不公平', score: 6 },
        { label: '明显不公', score: 3 }, { label: '非常不公平', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '是否有被当众批评或羞辱', options: [
        { label: '没有', score: 9 }, { label: '偶尔', score: 6 },
        { label: '经常', score: 3 }, { label: '非常严重', score: 1 }
      ] }
    ]
  };
}

// 发展与替代
function createDevelopmentBoard() {
  return {
    weight: 0.20, title: '发展与替代', icon: '📈',
    desc: '评估技能积累、可替代性与行业前景',
    items: [
      { type: 'single', selected: null, weight: 0.25, title: '当前工作是否能积累技能', options: [
        { label: '技能成长明显', score: 9 }, { label: '有一定成长', score: 7 },
        { label: '成长有限', score: 4 }, { label: '无积累', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.25, title: '同类岗位替代机会多少', options: [
        { label: '机会很多', score: 9 }, { label: '有一些机会', score: 6 },
        { label: '机会不多', score: 3 }, { label: '几乎没有', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '是否有晋升通道', options: [
        { label: '有清晰通道', score: 9 }, { label: '有但不清晰', score: 6 },
        { label: '基本没有', score: 3 }, { label: '完全没有', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '工作内容是否容易被替代', options: [
        { label: '很难被替代', score: 9 }, { label: '有一定稀缺性', score: 7 },
        { label: '容易被替代', score: 3 }, { label: '随时可替代', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '这份工作对年龄的敏感度', options: [
        { label: '年龄友好', score: 9 }, { label: '基本友好', score: 7 },
        { label: '有些敏感', score: 3 }, { label: '年龄歧视明显', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '行业本身的发展前景', options: [
        { label: '前景好', score: 9 }, { label: '前景一般', score: 7 },
        { label: '在萎缩', score: 3 }, { label: '前景差', score: 1 }
      ] }
    ]
  };
}

// 城市与机会
function createCityBoard() {
  return {
    enabled: true, weight: 0.55, title: '城市与机会', icon: '🏙️',
    desc: '评估当前城市的生活成本、住房与就业机会',
    items: [
      { type: 'single', selected: null, weight: 0.20, title: '城市生活成本压力', options: [
        { label: '压力很小', score: 9 }, { label: '可以接受', score: 7 },
        { label: '压力较大', score: 4 }, { label: '压力很大', score: 2 }
      ] },
      { type: 'single', selected: null, weight: 0.20, title: '同城找到类似收入工作的难度', options: [
        { label: '不难', score: 9 }, { label: '需要一段时间', score: 6 },
        { label: '比较难', score: 3 }, { label: '很难', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '这份工作是否靠近家人或主要生活圈', options: [
        { label: '很近', score: 9 }, { label: '同城', score: 7 },
        { label: '异地但可接受', score: 4 }, { label: '离家很远', score: 2 }
      ] },
      { type: 'single', selected: null, weight: 0.15, title: '是否打算长期留在这座城市', options: [
        { label: '打算长期留', score: 8 }, { label: '暂时过渡', score: 6 },
        { label: '不确定', score: 5 }, { label: '不打算留', score: 4 }
      ] },
      { type: 'single', selected: null, weight: 0.18, title: '住房或住宿压力', options: [
        { label: '很低', score: 9 }, { label: '可接受', score: 7 },
        { label: '较高', score: 4 }, { label: '很高', score: 2 }
      ] },
      { type: 'single', selected: null, weight: 0.12, title: '吃饭和日常生活便利度', options: [
        { label: '方便且便宜', score: 9 }, { label: '基本可接受', score: 7 },
        { label: '成本偏高', score: 4 }, { label: '很不方便', score: 2 }
      ] }
    ]
  };
}

// 家庭与现金流
function createFamilyCashBoard() {
  return {
    enabled: true, weight: 0.45, title: '家庭与现金流', icon: '🏠',
    desc: '评估存款、家庭负担与短期收入中断风险',
    items: [
      { type: 'single', selected: null, weight: 0.15, title: '当前存款能支撑多久生活', options: [
        { label: '6个月以上', score: 9 }, { label: '3-6个月', score: 7 },
        { label: '1-3个月', score: 4 }, { label: '不到1个月', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '家庭每月固定支出压力', options: [
        { label: '很低', score: 9 }, { label: '可控', score: 7 },
        { label: '较高', score: 4 }, { label: '非常高', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '是否有房贷、车贷、网贷或其他债务', options: [
        { label: '没有', score: 9 }, { label: '有但压力小', score: 7 },
        { label: '压力较大', score: 3 }, { label: '已经影响生活', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '子女照护压力', options: [
        { label: '没有或压力很小', score: 9 }, { label: '偶尔需要兼顾', score: 7 },
        { label: '压力较大', score: 4 }, { label: '压力很大', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.05, title: '父母是否健在', options: [
        { label: '均健在', score: 7 }, { label: '一方健在', score: 6 },
        { label: '均已故', score: 7 }, { label: '不方便说明', score: 5 }
      ] },
      { type: 'single', selected: null, weight: 0.05, title: '父母是否退休', options: [
        { label: '均已退休', score: 7 }, { label: '一方退休', score: 6 },
        { label: '均未退休', score: 6 }, { label: '不适用/不清楚', score: 5 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '父母是否有退休金', options: [
        { label: '都有且够用', score: 9 }, { label: '有但不多', score: 6 },
        { label: '一方有', score: 5 }, { label: '基本没有', score: 2 }, { label: '不清楚', score: 4 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '父母医疗支出压力', options: [
        { label: '基本没有', score: 9 }, { label: '偶尔有', score: 7 },
        { label: '较高', score: 4 }, { label: '长期较高', score: 1 }, { label: '不方便说明', score: 5 }
      ] },
      { type: 'single', selected: null, weight: 0.10, title: '父母是否需要你长期照顾', options: [
        { label: '不需要', score: 9 }, { label: '偶尔需要', score: 7 },
        { label: '经常需要', score: 4 }, { label: '基本离不开', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.05, title: '是否需要考虑配偶父母/岳父母情况', options: [
        { label: '不需要', score: 8 }, { label: '需要', score: 5 }, { label: '暂不确定', score: 5 }
      ] },
      { type: 'single', selected: null, weight: 0.05, title: '配偶父母/岳父母是否有退休金', options: [
        { label: '不适用', score: 7 }, { label: '都有且够用', score: 9 },
        { label: '有但不多', score: 6 }, { label: '一方有', score: 5 }, { label: '基本没有', score: 2 }, { label: '不清楚', score: 4 }
      ] },
      { type: 'single', selected: null, weight: 0.05, title: '配偶父母/岳父母医疗支出压力', options: [
        { label: '不适用', score: 7 }, { label: '基本没有', score: 9 },
        { label: '偶尔有', score: 7 }, { label: '较高', score: 4 }, { label: '长期较高', score: 1 }, { label: '不方便说明', score: 5 }
      ] },
      { type: 'single', selected: null, weight: 0.05, title: '家人是否支持你换工作或离职', options: [
        { label: '支持', score: 9 }, { label: '理解但担心', score: 7 },
        { label: '不太支持', score: 4 }, { label: '强烈反对', score: 2 }
      ] },
      { type: 'single', selected: null, weight: 0.05, title: '如果短期收入中断,家里是否能帮忙', options: [
        { label: '可以', score: 9 }, { label: '能帮一点', score: 7 },
        { label: '基本不能', score: 4 }, { label: '还需要我支持家里', score: 1 }
      ] }
    ]
  };
}

// 主观题：在职
function createInCareerSubjective() {
  return {
    weight: 0.14, title: '主观去留意愿', icon: '🧭',
    desc: '你对当前这份工作的主观态度和选择倾向',
    items: [
      { type: 'single', selected: null, weight: 0.35, title: '你现在是否想离职？', options: [
        { label: '不想离职', score: 9 }, { label: '有点想', score: 6 },
        { label: '比较想', score: 3 }, { label: '非常想,已经受不了了', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.25, title: '如果短期内不离职,你是否还能继续坚持？', options: [
        { label: '可以稳定坚持半年以上', score: 9 }, { label: '可以坚持1-3个月', score: 6 },
        { label: '勉强坚持几周', score: 3 }, { label: '已经很难继续', score: 1 }
      ] },
      { type: 'single', selected: null, weight: 0.25, title: '你是否已经有下家或替代收入？', options: [
        { label: '已确认下家', score: 9 }, { label: '有几个机会在谈', score: 7 },
        { label: '还没有,但有存款', score: 5 }, { label: '没有下家,也没有缓冲', score: 1 }
      ] },
      { type: 'multi', selected: [], weight: 0, title: '你想离职的主要原因是什么？可多选', options: [
        { label: '收入太低', tags: ['income'] }, { label: '工时太长', tags: ['rest'] },
        { label: '身体吃不消', tags: ['health'] }, { label: '同事关系', tags: ['dignity'] },
        { label: '领导原因', tags: ['dignity'] }, { label: '企业制度', tags: ['insurance'] },
        { label: '没有发展', tags: ['development'] }, { label: '家庭原因', tags: ['family'] },
        { label: '通勤太远', tags: ['city'] }, { label: '工作危险', tags: ['safety'] },
        { label: '被拖欠/克扣工资', tags: ['income', 'insurance'] }, { label: '社保问题', tags: ['insurance'] },
        { label: '其他', tags: ['other'] }
      ] }
    ]
  };
}

// 主观题：新 offer
function createNewOfferSubjective() {
  return {
    weight: 0.14, title: '主观接受意愿', icon: '🧭',
    desc: '你对这个机会的主观接受倾向和担忧',
    items: [
      { type: 'single', selected: null, weight: 0.35, title: '你主观上想接受这份工作吗？', options: [
        { label: '不想去', score: 2 }, { label: '有点犹豫', score: 5 },
        { label: '比较想去', score: 7 }, { label: '很想去', score: 9 }
      ] },
      { type: 'multi', selected: [], weight: 0, title: '你接受这份工作的主要原因是什么？可多选', options: [
        { label: '收入更高', tags: ['income'] }, { label: '离家更近', tags: ['city'] },
        { label: '更稳定', tags: ['insurance'] }, { label: '有社保保障', tags: ['insurance'] },
        { label: '工作更轻松', tags: ['rest'] }, { label: '发展更好', tags: ['development'] },
        { label: '家庭需要', tags: ['family'] }, { label: '暂时没有更好选择', tags: ['fallback'] },
        { label: '其他', tags: ['other'] }
      ] },
      { type: 'multi', selected: [], weight: 0, title: '你对这份工作的担忧是什么？可多选', options: [
        { label: '工资不确定', tags: ['income'] }, { label: '社保不清楚', tags: ['insurance'] },
        { label: '工作强度不清楚', tags: ['rest'] }, { label: '领导/团队不清楚', tags: ['dignity'] },
        { label: '危险度不清楚', tags: ['safety'] }, { label: '通勤太远', tags: ['city'] },
        { label: '试用期风险', tags: ['insurance'] }, { label: '口头承诺太多', tags: ['insurance'] },
        { label: '其他', tags: ['other'] }
      ] },
      { type: 'single', selected: null, weight: 0.30, title: '如果入职后不合适,你的退出成本如何？', options: [
        { label: '退出成本很低', score: 9 }, { label: '有一些成本', score: 6 },
        { label: '成本较高', score: 3 }, { label: '很难退出', score: 1 }
      ] }
    ]
  };
}

// ========== 基础信息空模板 ==========
function createEmptyBasicInfo() {
  return {
    jobTitle: '', occupationType: '', employmentType: '', city: '', cityType: '',
    industry: '', companySize: '', promisedSalary: '', actualSalary: '',
    salaryStructure: '', socialSecurityType: '', personalSocialSecurityAmount: '',
    localAvgSalary: '', dailyWorkHours: '', monthlyRestDays: '',
    commuteDist: '', commuteDur: '', hasMajorDisease: '', diseaseDetail: '',
    workDangerLevel: '', hadWorkInjury: '', injuryHandledByCompany: ''
  };
}

// ========== AppState 初始化（轻量，启动时不创建题库） ==========
function createAppState() {
  return {
    mode: null,
    currentStep: 0,
    theme: 'light',
    guideClosed: false,
    basicInfo: createEmptyBasicInfo(),
    workScores: {},      // 按需填充 { income, insurance, rest, safety, dignity, development }
    realityScores: {},   // 按需填充 { city, familyCash }
    subjectiveScores: null,  // 按需创建 { inCareer, newOffer }
    history: []
  };
}

// ========== 按需确保板块存在 ==========
function ensureWorkBoard(boardKey) {
  if (!AppState) return;
  const existing = AppState.workScores[boardKey];
  // 检查数据完整性：必须有 items 且第一个 item 有 title
  if (existing && existing.items && existing.items.length > 0 && existing.items[0].title) {
    return;
  }
  const map = {
    income: createIncomeBoard,
    insurance: createInsuranceBoard,
    rest: createRestBoard,
    safety: createSafetyBoard,
    dignity: createDignityBoard,
    development: createDevelopmentBoard
  };
  if (map[boardKey]) {
    AppState.workScores[boardKey] = map[boardKey]();
  }
}

function ensureRealityBoard(boardKey) {
  if (!AppState) return;
  const existing = AppState.realityScores[boardKey];
  // 检查数据完整性
  if (existing && existing.items && existing.items.length > 0 && existing.items[0].title) {
    return;
  }
  if (boardKey === 'city') AppState.realityScores.city = createCityBoard();
  if (boardKey === 'familyCash') AppState.realityScores.familyCash = createFamilyCashBoard();
}

function ensureSubjectiveScores() {
  if (!AppState) return;
  const existing = AppState.subjectiveScores;
  // 检查数据完整性
  if (existing && existing.inCareer && existing.inCareer.items && 
      existing.inCareer.items.length > 0 && existing.inCareer.items[0].title) {
    return;
  }
  AppState.subjectiveScores = {
    inCareer: createInCareerSubjective(),
    newOffer: createNewOfferSubjective()
  };
}

function ensureAllScoreBoards() {
  if (!AppState) return;
  const workKeys = ['income', 'insurance', 'rest', 'safety', 'dignity', 'development'];
  workKeys.forEach(function(key) { ensureWorkBoard(key); });
  ensureRealityBoard('city');
  ensureRealityBoard('familyCash');
  ensureSubjectiveScores();
}

// ========== 生成报告（只在 Step 11 调用） ==========
function generateReport() {
  ensureSubjectiveScores();
  const mode = AppState.mode;
  const workKeys = ['income', 'insurance', 'rest', 'safety', 'dignity', 'development'];
  const realityKeys = ['city', 'familyCash'];
  const subjs = AppState.subjectiveScores;
  const modeIsNew = mode === 'new_offer';
  const subjData = modeIsNew ? (subjs && subjs.newOffer) : (subjs && subjs.inCareer);

  // 计算工作板块
  let workSum = 0, workWeightSum = 0;
  const boardScores = {};
  for (let i = 0; i < workKeys.length; i++) {
    const key = workKeys[i];
    const board = AppState.workScores[key];
    if (!board) continue;
    const avg = calcBoardAverage(board);
    const w = Number(board.weight) || 0;
    workSum += avg * w;
    workWeightSum += w;
    boardScores[key] = { score: round1(avg * 10), weight: w, title: board.title, icon: board.icon };
  }
  const workAvg = workWeightSum > 0 ? workSum / workWeightSum : 5;
  const workTotal = round1(workAvg * 10);

  // 计算现实维度
  let realityEnabledCount = 0, realitySum = 0, realityWeightSum = 0;
  for (let i = 0; i < realityKeys.length; i++) {
    const key = realityKeys[i];
    const board = AppState.realityScores[key];
    if (!board) continue;
    if (board.enabled === false) {
      boardScores[key] = { score: null, weight: 0, enabled: false, title: board.title, icon: board.icon };
      continue;
    }
    realityEnabledCount++;
    const avg = calcBoardAverage(board);
    const w = Number(board.weight) || 0;
    realitySum += avg * w;
    realityWeightSum += w;
    boardScores[key] = { score: round1(avg * 10), weight: w, enabled: true, title: board.title, icon: board.icon };
  }
  const realityAvg = realityEnabledCount > 0 && realityWeightSum > 0 ? realitySum / realityWeightSum : 5;
  const realityTotal = realityEnabledCount > 0 ? round1(realityAvg * 10) : null;

  // 计算主观板块
  const subjItems = subjData && subjData.items ? subjData.items : [];
  let subjSum = 0, subjWeightSum = 0;
  for (let i = 0; i < subjItems.length; i++) {
    const it = subjItems[i];
    if (it.type === 'single') {
      const w = Number(it.weight) || 0;
      subjSum += getChoiceScore(it) * w;
      subjWeightSum += w;
    }
  }
  const subjAvg = subjWeightSum > 0 ? subjSum / subjWeightSum : 5;
  const subjTotal = round1(subjAvg * 10);

  // 综合总分
  let total;
  if (realityEnabledCount > 0) {
    total = workAvg * 10 * 0.6 + realityAvg * 10 * 0.25 + subjAvg * 10 * 0.15;
  } else {
    total = workAvg * 10 * 0.75 + subjAvg * 10 * 0.25;
  }
  if (total < 0) total = 0;
  if (total > 100) total = 100;
  total = round1(total);

  // 风险提醒
  const reminders = [];
  for (let i = 0; i < workKeys.length; i++) {
    const key = workKeys[i];
    const bs = boardScores[key];
    if (!bs || !bs.score) continue;
    if (Number(bs.score) <= 59) {
      reminders.push({
        icon: bs.icon,
        title: bs.title + ' 偏低',
        text: '此板块评估为' + getScoreLabel(bs.score).text + ',建议重点关注。',
        color: getScoreColorHex(bs.score)
      });
    }
  }

  const bi = AppState.basicInfo;
  const modeText = modeIsNew ? '新工作评估' : '当前工作评估';

  return {
    modeText,
    score: total,
    scoreColor: getScoreColorHex(total),
    scorePercent: Math.round(total),
    riskLevel: getRiskLevel(total),
    conclusion: getConclusion(total, mode),
    workTotal,
    realityTotal,
    subjectiveTotal: subjTotal,
    boardAnalyses: workKeys.concat(realityKeys).map(function(key) {
      const bs = boardScores[key];
      if (!bs || bs.enabled === false) return null;
      return {
        key, title: bs.title, icon: bs.icon,
        score: bs.score,
        color: getScoreColorHex(bs.score),
        level: getScoreLabel(bs.score).text
      };
    }).filter(Boolean),
    riskReminders: reminders,
    suggestions: [
      { title: '整理工资与合同证据', text: '妥善保存劳动合同、工资条、打卡记录、工牌与聊天证据,是维护自身权益的基础。', icon: '📋' },
      { title: '准备3-6个月生活缓冲', text: '若评估结果偏弱,建议优先建立存款与兼职收入缓冲,避免因冲动离职陷入短期现金流困难。', icon: '💰' },
      { title: '更新简历并了解市场行情', text: '每半年更新一次简历、面试一两家同类岗位,能帮你更准确判断自身市场价值。', icon: '📝' },
      { title: '制定明确的离开/改善时间表', text: '如果评估结果为一般或以下,建议为自己制定"改善清单"或"离开时间表",避免长期被动消耗。', icon: '🧭' }
    ],
    toolSection: {
      title: '下一步行动工具',
      items: [
        { icon: '📋', title: '证据清单', text: '保存劳动合同、工资条、打卡记录、工牌、聊天记录。' },
        { icon: '☎️', title: '维权热线', text: '劳动保障咨询:12333; 如遇拖欠工资可直接致电或申请法律援助。' },
        { icon: '🗂️', title: '简历维护', text: '每半年更新一次简历,定期面试,保持对市场的敏感度。' }
      ]
    },
    jobTitle: bi.jobTitle,
    city: bi.city,
    occupationType: bi.occupationType,
    cityType: bi.cityType,
    actualSalary: bi.actualSalary,
    socialSecurityType: bi.socialSecurityType,
    monthlyRestDays: bi.monthlyRestDays
  };
}

// ========== Page ==========
Page({
  // data 只保留当前渲染需要的字段
  data: {
    theme: 'light',
    mode: null,
    currentStep: 0,
    guideClosed: false,

    // 基础信息（Step 1）
    basicInfo: {},
    basicInfoIdx: {
      salaryStructureIdx: 0, companySizeIdx: 0, industryIdx: 0,
      occupationTypeIdx: 0, employmentTypeIdx: 0, cityTypeIdx: 0,
      socialSecurityTypeIdx: 0, diseaseTypeIdx: 0, dangerLevelIdx: 0,
      injuryTypeIdx: 0, injuryCompanyIdx: 0
    },

    // 工作板块（Step 2-7）
    currentBoardKey: '',
    currentBoardData: null,

    // 现实板块（Step 8-9）
    currentRealityKey: '',
    currentRealityBoardData: null,

    // 主观板块（Step 10）
    subjectiveData: null,

    // 报告（Step 11）
    report: null,

    // 历史记录
    history: [],

    // 步骤列表
    steps: [
      { num: 1, title: '基础信息' }, { num: 2, title: '收入与到手钱' },
      { num: 3, title: '社保与保障' }, { num: 4, title: '工时与休息' },
      { num: 5, title: '安全与健康' }, { num: 6, title: '管理与尊严' },
      { num: 7, title: '发展与替代' }, { num: 8, title: '城市与机会' },
      { num: 9, title: '家庭与现金流' }, { num: 10, title: '主观意愿' },
      { num: 11, title: '综合报告' }
    ],

    // 进度条简化字段
    totalSteps: 11,
    currentStepTitle: '',
    progressPercent: 0,

    // 当前板块均分
    currentBoardAverage: '5.0',

    // Picker 选项
    salaryStructureOptions: SALARY_STRUCTURE,
    companySizeOptions: COMPANY_SIZE,
    industryOptions: INDUSTRY,
    sourceOptions: SOURCE_LEVELS,
    occupationTypeOptions: OCCUPATION_TYPE,
    employmentTypeOptions: EMPLOYMENT_TYPE,
    cityTypeOptions: CITY_TYPE,
    socialSecurityTypeOptions: SOCIAL_SECURITY_TYPE,
    diseaseTypeOptions: DISEASE_TYPE,
    dangerLevelOptions: DANGER_LEVEL,
    injuryTypeOptions: INJURY_TYPE,
    injuryCompanyOptions: INJURY_COMPANY
  },

  // ========== 数据归一化：确保 item.name 始终存在 ==========
  normalizeItems(board) {
    if (!board || !Array.isArray(board.items)) return board;

    board.items = board.items.map(function(item, index) {
      return {
        type: item.type,
        selected: item.selected,
        weight: item.weight,
        options: item.options,
        reverse: item.reverse,
        uncertain: item.uncertain,
        desc: item.desc,
        name: item.name || item.title || item.question || item.text || ('第 ' + (index + 1) + ' 题')
      };
    });

    return board;
  },

  // ========== 计算当前板块均分（单选加权） ==========
  calcChoiceBoardAverage(board) {
    if (!board || !Array.isArray(board.items)) return '5.0';

    let total = 0;
    let weightSum = 0;

    board.items.forEach(function(item) {
      if (!item || item.type !== 'single') return;
      if (!item.weight || !Array.isArray(item.options)) return;

      let score = 5;
      if (item.selected !== null && item.selected !== undefined && item.options[item.selected]) {
        score = Number(item.options[item.selected].score || 5);
      }

      if (item.reverse) {
        score = 11 - score;
      }

      const weight = Number(item.weight || 0);
      total += score * weight;
      weightSum += weight;
    });

    if (!weightSum) return '5.0';
    return (total / weightSum).toFixed(1);
  },

  // ========== 给 options 补 checked 字段（供 WXML 直接渲染） ==========
  normalizeChoiceState(board) {
    if (!board || !Array.isArray(board.items)) return board;

    board.items = board.items.map(function(item) {
      if (!item) return item;

      const normalizedSelected = item.type === 'multi'
        ? (Array.isArray(item.selected) ? item.selected.slice() : [])
        : item.selected;

      const opts = (item.options || []).map(function(opt, optIndex) {
        const checked = item.type === 'multi'
          ? Array.isArray(normalizedSelected) && normalizedSelected.indexOf(optIndex) > -1
          : normalizedSelected === optIndex;
        return Object.assign({}, opt, { checked: checked });
      });

      return Object.assign({}, item, { selected: normalizedSelected, options: opts });
    });

    return board;
  },

  // ========== onLoad：轻量初始化 ==========
  onLoad() {
    AppState = createAppState();
    let stored = null;
    try { stored = wx.getStorageSync(STATE_KEY); } catch (e) { stored = null; }
    if (stored && isPlainObject(stored)) {
      // 合并已有状态（workScores/realityScores 懒加载，不覆盖）
      AppState.mode = stored.mode !== undefined ? stored.mode : null;
      AppState.currentStep = stored.currentStep !== undefined ? Number(stored.currentStep) : 0;
      AppState.guideClosed = stored.guideClosed || false;
      if (stored.basicInfo) deepMerge(AppState.basicInfo, stored.basicInfo);
      if (stored.workScores) AppState.workScores = stored.workScores;
      if (stored.realityScores) AppState.realityScores = stored.realityScores;
      if (stored.subjectiveScores) AppState.subjectiveScores = stored.subjectiveScores;
      if (stored.history) AppState.history = stored.history;
    }

    // 恢复主题
    let themeOverride = null;
    try { themeOverride = wx.getStorageSync(THEME_KEY); } catch (e) { themeOverride = null; }
    if (themeOverride === 'dark') AppState.theme = 'dark';

    // 恢复引导关闭状态
    let guideOverride = null;
    try { guideOverride = wx.getStorageSync(GUIDE_KEY); } catch (e) { guideOverride = null; }
    if (guideOverride === true || guideOverride === 'true' || guideOverride === 1) {
      AppState.guideClosed = true;
    }

    // 确保 currentStep 是安全数字
    const safeStep = Number(AppState.currentStep);
    if (isNaN(safeStep) || safeStep < 0 || safeStep > 11) {
      AppState.currentStep = 0;
    } else {
      AppState.currentStep = safeStep;
    }

    const historyArr = Array.isArray(AppState.history) ? AppState.history : [];

    // 构建 basicInfoIdx
    const bi = AppState.basicInfo;
    const basicInfoIdx = {
      salaryStructureIdx: indexOfText(SALARY_STRUCTURE, bi.salaryStructure),
      companySizeIdx: indexOfText(COMPANY_SIZE, bi.companySize),
      industryIdx: indexOfText(INDUSTRY, bi.industry),
      occupationTypeIdx: indexOfText(OCCUPATION_TYPE, bi.occupationType),
      employmentTypeIdx: indexOfText(EMPLOYMENT_TYPE, bi.employmentType),
      cityTypeIdx: indexOfText(CITY_TYPE, bi.cityType),
      socialSecurityTypeIdx: indexOfText(SOCIAL_SECURITY_TYPE, bi.socialSecurityType),
      diseaseTypeIdx: indexOfText(DISEASE_TYPE, bi.hasMajorDisease),
      dangerLevelIdx: indexOfText(DANGER_LEVEL, bi.workDangerLevel),
      injuryTypeIdx: indexOfText(INJURY_TYPE, bi.hadWorkInjury),
      injuryCompanyIdx: indexOfText(INJURY_COMPANY, bi.injuryHandledByCompany)
    };

    const stepTitlesMap = {
      1: '基础信息', 2: '收入与到手钱', 3: '社保与保障', 4: '工时与休息',
      5: '安全与健康', 6: '管理与尊严', 7: '发展与替代', 8: '城市与机会',
      9: '家庭与现金流', 10: '主观意愿', 11: '综合报告'
    };
    const initTitle = stepTitlesMap[AppState.currentStep] || '';
    const initPercent = AppState.currentStep > 0 ? Math.round((AppState.currentStep / 11) * 100) : 0;

    this.setData({
      theme: AppState.theme,
      mode: AppState.mode,
      currentStep: AppState.currentStep,
      currentStepTitle: initTitle,
      progressPercent: initPercent,
      guideClosed: AppState.guideClosed,
      basicInfo: bi,
      basicInfoIdx: basicInfoIdx,
      history: historyArr,
      currentBoardData: null,
      currentRealityBoardData: null,
      subjectiveData: null,
      report: null
    });

    // 按步骤懒加载当前数据
    this.prepareStepData(AppState.currentStep);
  },

  // ========== 按步骤懒加载数据 ==========
  prepareStepData(step) {
    const s = Number(step);
    if (s === 0) {
      // 首页：清空所有渲染数据
      this.setData({
        currentBoardData: null,
        currentRealityBoardData: null,
        subjectiveData: null,
        report: null
      });
      return;
    }

    if (s === 1) {
      // 基础信息页
      this.setData({
        basicInfo: AppState.basicInfo,
        currentBoardData: null,
        currentRealityBoardData: null,
        subjectiveData: null,
        report: null
      });
      return;
    }

    if (s >= 2 && s <= 7) {
      // 工作板块
      const boardKey = getWorkBoardKey(s);
      ensureWorkBoard(boardKey);
      const board = AppState.workScores[boardKey];
      if (!board) {
        this.setData({ currentBoardData: null, currentBoardKey: '', currentBoardAverage: '5.0' });
        return;
      }
      const boardCopy = this.normalizeItems(JSON.parse(JSON.stringify(board)));
      const average = this.calcChoiceBoardAverage(boardCopy);
      this.setData({
        currentBoardKey: boardKey,
        currentBoardData: boardCopy,
        currentBoardAverage: average,
        currentRealityBoardData: null,
        subjectiveData: null,
        report: null
      });
      return;
    }

    if (s === 8) {
      ensureRealityBoard('city');
      const board = AppState.realityScores.city;
      if (!board) {
        this.setData({ currentRealityKey: '', currentRealityBoardData: null, currentBoardAverage: '5.0' });
        return;
      }
      const boardCopy = this.normalizeItems(JSON.parse(JSON.stringify(board)));
      const average = this.calcChoiceBoardAverage(boardCopy);
      this.setData({
        currentRealityKey: 'city',
        currentRealityBoardData: boardCopy,
        currentBoardAverage: average,
        currentBoardData: null,
        subjectiveData: null,
        report: null
      });
      return;
    }

    if (s === 9) {
      ensureRealityBoard('familyCash');
      const board = AppState.realityScores.familyCash;
      if (!board) {
        this.setData({ currentRealityKey: '', currentRealityBoardData: null, currentBoardAverage: '5.0' });
        return;
      }
      const boardCopy = this.normalizeItems(JSON.parse(JSON.stringify(board)));
      const average = this.calcChoiceBoardAverage(boardCopy);
      this.setData({
        currentRealityKey: 'familyCash',
        currentRealityBoardData: boardCopy,
        currentBoardAverage: average,
        currentBoardData: null,
        subjectiveData: null,
        report: null
      });
      return;
    }

    if (s === 10) {
      ensureSubjectiveScores();
      const modeIsNew = AppState.mode === 'new_offer';
      const subj = modeIsNew ? AppState.subjectiveScores.newOffer : AppState.subjectiveScores.inCareer;
      if (!subj) {
        this.setData({ subjectiveData: null, currentBoardAverage: '5.0' });
        return;
      }
      const subjCopy = this.normalizeChoiceState(this.normalizeItems(JSON.parse(JSON.stringify(subj))));
      const average = this.calcChoiceBoardAverage(subjCopy);
      this.setData({
        subjectiveData: subjCopy,
        currentBoardAverage: average,
        currentBoardData: null,
        currentRealityBoardData: null,
        report: null
      });
      return;
    }

    if (s === 11) {
      // 综合报告：先确保所有板块已初始化
      ensureAllScoreBoards();
      const reportObj = generateReport();
      this.saveHistoryRecord(reportObj);
      this.setData({
        report: reportObj,
        history: AppState.history.slice(),
        currentBoardData: null,
        currentRealityBoardData: null,
        subjectiveData: null
      });
      return;
    }
  },

  // ========== 步骤切换 ==========
  updateStep(stepNum) {
    const step = Number(stepNum);
    if (isNaN(step) || step < 0 || step > 11) return;
    const totalSteps = 11;
    const stepTitles = {
      1: '基础信息', 2: '收入与到手钱', 3: '社保与保障', 4: '工时与休息',
      5: '安全与健康', 6: '管理与尊严', 7: '发展与替代', 8: '城市与机会',
      9: '家庭与现金流', 10: '主观意愿', 11: '综合报告'
    };
    const currentStepTitle = stepTitles[step] || '';
    const progressPercent = step > 0 ? Math.round((step / totalSteps) * 100) : 0;
    AppState.currentStep = step;
    this.setData({
      currentStep: step,
      currentStepTitle: currentStepTitle,
      progressPercent: progressPercent
    });
    this.prepareStepData(step);
    this.saveStateDebounced();
    try { wx.pageScrollTo({ scrollTop: 0, duration: 200 }); } catch (e) {}
  },

  nextStep() {
    const current = Number(this.data.currentStep) || 0;
    if (current === 1) {
      if (!AppState.basicInfo.jobTitle) {
        try { wx.showToast({ title: '请填写岗位名称', icon: 'none' }); } catch (e) {}
        return;
      }
    }
    if (current >= 2 && current <= 9) {
      let board = null;
      if (current <= 7) {
        const key = getWorkBoardKey(current);
        if (AppState.workScores[key]) board = AppState.workScores[key];
      } else {
        const key = current === 8 ? 'city' : 'familyCash';
        if (AppState.realityScores[key]) board = AppState.realityScores[key];
      }
      if (board && (board.enabled === undefined || board.enabled)) {
        if (!isBoardFullySelected(board)) {
          try { wx.showToast({ title: '当前板块还有题目未选择', icon: 'none' }); } catch (e) {}
        }
      }
    }
    this.updateStep(Math.min(current + 1, 11));
  },

  prevStep() {
    const current = Number(this.data.currentStep) || 0;
    this.updateStep(Math.max(current - 1, 0));
  },

  // ========== 选择模式 ==========
  selectMode(e) {
    const mode = e.currentTarget.dataset.mode;
    AppState.mode = mode;
    this.setData({ mode: mode });
    this.updateStep(1);
  },

  // ========== 基础信息输入 ==========
  handleInput(e) {
    const field = e.currentTarget.dataset.key;
    const value = e.detail.value;
    if (!field) return;
    AppState.basicInfo[field] = value;
    const patch = {};
    patch['basicInfo.' + field] = value;
    this.setData(patch);
    this.saveStateDebounced();
  },

  handlePickerChange(e) {
    const field = e.currentTarget.dataset.key;
    const idx = Number(e.detail.value);
    if (!field || isNaN(idx)) return;
    let options = null, idxField = null;
    if (field === 'salaryStructure') { options = SALARY_STRUCTURE; idxField = 'basicInfoIdx.salaryStructureIdx'; }
    else if (field === 'companySize') { options = COMPANY_SIZE; idxField = 'basicInfoIdx.companySizeIdx'; }
    else if (field === 'industry') { options = INDUSTRY; idxField = 'basicInfoIdx.industryIdx'; }
    else if (field === 'occupationType') { options = OCCUPATION_TYPE; idxField = 'basicInfoIdx.occupationTypeIdx'; }
    else if (field === 'employmentType') { options = EMPLOYMENT_TYPE; idxField = 'basicInfoIdx.employmentTypeIdx'; }
    else if (field === 'cityType') { options = CITY_TYPE; idxField = 'basicInfoIdx.cityTypeIdx'; }
    else if (field === 'socialSecurityType') { options = SOCIAL_SECURITY_TYPE; idxField = 'basicInfoIdx.socialSecurityTypeIdx'; }
    else if (field === 'hasMajorDisease') { options = DISEASE_TYPE; idxField = 'basicInfoIdx.diseaseTypeIdx'; }
    else if (field === 'workDangerLevel') { options = DANGER_LEVEL; idxField = 'basicInfoIdx.dangerLevelIdx'; }
    else if (field === 'hadWorkInjury') { options = INJURY_TYPE; idxField = 'basicInfoIdx.injuryTypeIdx'; }
    else if (field === 'injuryHandledByCompany') { options = INJURY_COMPANY; idxField = 'basicInfoIdx.injuryCompanyIdx'; }
    if (!options || idx < 0 || idx >= options.length) return;
    const textVal = options[idx];
    AppState.basicInfo[field] = textVal;
    const patch = {};
    patch['basicInfo.' + field] = textVal;
    if (idxField) patch[idxField] = idx;
    this.setData(patch);
    this.saveStateDebounced();
  },

  // ========== 工作板块选项点击 ==========
  handleWorkChoice(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const optIdx = Number(e.currentTarget.dataset.optionIndex);
    if (isNaN(idx) || isNaN(optIdx)) return;
    const boardKey = this.data.currentBoardKey;
    if (!boardKey || !AppState.workScores[boardKey]) return;
    const board = AppState.workScores[boardKey];
    if (!board.items || !board.items[idx]) return;
    board.items[idx].selected = optIdx;
    const normalized = this.normalizeItems(JSON.parse(JSON.stringify(board)));
    const average = this.calcChoiceBoardAverage(normalized);
    const patch = {};
    patch['currentBoardData.items[' + idx + '].selected'] = optIdx;
    patch['currentBoardAverage'] = average;
    this.setData(patch);
    this.saveStateDebounced();
  },

  // ========== 现实板块选项点击（城市/家庭） ==========
  handleRealityChoice(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const optIdx = Number(e.currentTarget.dataset.optionIndex);
    if (isNaN(idx) || isNaN(optIdx)) return;
    const boardKey = this.data.currentRealityKey;
    if (!boardKey || !AppState.realityScores[boardKey]) return;
    const board = AppState.realityScores[boardKey];
    if (!board.items || !board.items[idx]) return;
    board.items[idx].selected = optIdx;
    const normalized = this.normalizeItems(JSON.parse(JSON.stringify(board)));
    const average = this.calcChoiceBoardAverage(normalized);
    const patch = {};
    patch['currentRealityBoardData.items[' + idx + '].selected'] = optIdx;
    patch['currentBoardAverage'] = average;
    this.setData(patch);
    this.saveStateDebounced();
  },

  // ========== 主观板块：单选题点击 ==========
  handleSubjectiveSingleChoice(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const optIdx = Number(e.currentTarget.dataset.optionIndex);
    if (isNaN(idx) || isNaN(optIdx)) return;
    ensureSubjectiveScores();
    const modeIsNew = AppState.mode === 'new_offer';
    const subjData = modeIsNew
      ? (AppState.subjectiveScores && AppState.subjectiveScores.newOffer)
      : (AppState.subjectiveScores && AppState.subjectiveScores.inCareer);
    if (!subjData || !subjData.items || !subjData.items[idx]) return;
    subjData.items[idx].selected = optIdx;

    const board = this.normalizeChoiceState(this.normalizeItems(JSON.parse(JSON.stringify(subjData))));
    const average = this.calcChoiceBoardAverage(board);

    this.setData({
      subjectiveData: board,
      currentBoardAverage: average
    });
    this.saveStateDebounced();
  },

  // ========== 主观板块：多选题点击 ==========
  handleSubjectiveMultiChoice(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const optIdx = Number(e.currentTarget.dataset.optionIndex);
    if (isNaN(idx) || isNaN(optIdx)) return;
    ensureSubjectiveScores();
    const modeIsNew = AppState.mode === 'new_offer';
    const subjData = modeIsNew
      ? (AppState.subjectiveScores && AppState.subjectiveScores.newOffer)
      : (AppState.subjectiveScores && AppState.subjectiveScores.inCareer);
    if (!subjData || !subjData.items || !subjData.items[idx]) return;
    const item = subjData.items[idx];
    if (!Array.isArray(item.selected)) item.selected = [];
    const pos = item.selected.indexOf(optIdx);
    if (pos > -1) {
      item.selected.splice(pos, 1);
    } else {
      item.selected.push(optIdx);
    }

    const board = this.normalizeChoiceState(this.normalizeItems(JSON.parse(JSON.stringify(subjData))));
    const average = this.calcChoiceBoardAverage(board);

    this.setData({
      subjectiveData: board,
      currentBoardAverage: average
    });
    this.saveStateDebounced();
  },

  // ========== 现实板块开关 ==========
  toggleRealityBoard(e) {
    const boardKey = e.currentTarget.dataset.board;
    if (!boardKey || !AppState.realityScores[boardKey]) return;
    const board = AppState.realityScores[boardKey];
    board.enabled = !(board.enabled !== false);
    if (this.data.currentRealityKey === boardKey) {
      this.setData({ 'currentRealityBoardData.enabled': board.enabled });
    }
    this.saveStateDebounced();
    try {
      wx.showToast({ title: board.enabled ? '已纳入评估' : '已关闭此板块', icon: 'none' });
    } catch (e) {}
  },

  // ========== 本地缓存 ==========
  saveState() {
    if (!AppState) return;
    try {
      wx.setStorageSync(STATE_KEY, {
        mode: AppState.mode,
        currentStep: AppState.currentStep,
        theme: AppState.theme,
        guideClosed: AppState.guideClosed,
        basicInfo: AppState.basicInfo,
        workScores: AppState.workScores,
        realityScores: AppState.realityScores,
        subjectiveScores: AppState.subjectiveScores,
        history: AppState.history
      });
    } catch (e) {}
  },

  saveStateDebounced() {
    if (_saveTimer) { clearTimeout(_saveTimer); _saveTimer = null; }
    const self = this;
    _saveTimer = setTimeout(function() { self.saveState(); }, 300);
  },

  clearState() {
    try { wx.removeStorageSync(STATE_KEY); } catch (e) {}
    try { wx.removeStorageSync(THEME_KEY); } catch (e) {}
    try { wx.removeStorageSync(GUIDE_KEY); } catch (e) {}
    AppState = createAppState();
    this.setData({
      theme: 'light', mode: null, currentStep: 0, guideClosed: false,
      basicInfo: createEmptyBasicInfo(),
      basicInfoIdx: {
        salaryStructureIdx: 0, companySizeIdx: 0, industryIdx: 0,
        occupationTypeIdx: 0, employmentTypeIdx: 0, cityTypeIdx: 0,
        socialSecurityTypeIdx: 0, diseaseTypeIdx: 0, dangerLevelIdx: 0,
        injuryTypeIdx: 0, injuryCompanyIdx: 0
      },
      currentBoardKey: '', currentBoardData: null,
      currentRealityKey: '', currentRealityBoardData: null,
      subjectiveData: null, report: null, history: []
    });
    try { wx.showToast({ title: '已重置所有数据', icon: 'success' }); } catch (e) {}
  },

  // ========== 主题 & 引导 ==========
  toggleTheme() {
    const nextTheme = this.data.theme === 'dark' ? 'light' : 'dark';
    AppState.theme = nextTheme;
    this.setData({ theme: nextTheme });
    try { wx.setStorageSync(THEME_KEY, nextTheme); } catch (e) {}
    this.saveStateDebounced();
  },

  closeGuide() {
    AppState.guideClosed = true;
    this.setData({ guideClosed: true });
    try { wx.setStorageSync(GUIDE_KEY, true); } catch (e) {}
    this.saveStateDebounced();
  },

  confirmClearAll() {
    const self = this;
    wx.showModal({
      title: '确认重置',
      content: '将清空当前所有填写数据和历史记录,此操作不可恢复。',
      confirmText: '确认重置', confirmColor: '#d92d20',
      success: function(res) { if (res.confirm) self.clearState(); }
    });
  },

  // ========== 历史记录 ==========
  saveHistoryRecord(reportObj) {
    if (!AppState.history) AppState.history = [];
    const bi = AppState.basicInfo;
    const now = new Date();
    const pad = function(n) { return n < 10 ? '0' + n : '' + n; };
    const dateStr = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
    const record = {
      id: 'h_' + now.getTime() + '_' + Math.floor(Math.random() * 1000),
      mode: AppState.mode,
      modeText: reportObj.modeText || '',
      totalScore: reportObj.score || 0,
      riskLevel: reportObj.riskLevel ? reportObj.riskLevel.text : '',
      jobTitle: bi.jobTitle || '',
      city: bi.city || '',
      conclusion: reportObj.conclusion || '',
      date: dateStr
    };
    AppState.history.unshift(record);
    if (AppState.history.length > 20) AppState.history = AppState.history.slice(0, 20);
    this.saveState();
    try { this.setData({ history: AppState.history.slice() }); } catch (e) {}
  },

  clearHistory() {
    const self = this;
    wx.showModal({
      title: '清空历史记录',
      content: '将删除所有历史测评记录，此操作不可恢复。',
      confirmText: '确认清空', confirmColor: '#d92d20',
      success: function(res) {
        if (res.confirm) {
          AppState.history = [];
          self.saveState();
          self.setData({ history: [] });
          try { wx.showToast({ title: '已清空历史记录', icon: 'success' }); } catch (e) {}
        }
      }
    });
  },

  deleteHistoryItem(e) {
    const id = e.currentTarget.dataset.id;
    if (!id || !AppState.history) return;
    AppState.history = AppState.history.filter(function(item) { return item.id !== id; });
    this.saveState();
    this.setData({ history: AppState.history.slice() });
    try { wx.showToast({ title: '已删除该记录', icon: 'success' }); } catch (e) {}
  },

  // ========== 复制报告 ==========
  copyReport() {
    const r = this.data.report;
    const bi = AppState.basicInfo;
    const lines = [];
    lines.push('【职业评估报告】' + (r ? r.modeText : ''));
    lines.push('');
    lines.push('一、基本信息');
    if (bi.jobTitle) lines.push('岗位名称：' + bi.jobTitle);
    if (bi.city) lines.push('所在城市：' + bi.city);
    if (bi.occupationType) lines.push('职业分类：' + bi.occupationType);
    if (bi.employmentType) lines.push('用工关系：' + bi.employmentType);
    if (bi.cityType) lines.push('城市类型：' + bi.cityType);
    if (bi.actualSalary) lines.push('实际到手薪资：' + bi.actualSalary + '元/月');
    if (bi.socialSecurityType) lines.push('社保类型：' + bi.socialSecurityType);
    if (bi.dailyWorkHours) lines.push('每日工作时长：' + bi.dailyWorkHours + '小时');
    if (bi.monthlyRestDays) lines.push('月休天数：' + bi.monthlyRestDays + '天');
    if (r) {
      lines.push('');
      lines.push('二、综合评分');
      lines.push('综合参考分：' + r.score + '/100');
      if (r.riskLevel) lines.push('健康状态：' + r.riskLevel.text);
      lines.push('工作板块得分：' + (r.workTotal != null ? r.workTotal : '未评'));
      lines.push('现实维度得分：' + (r.realityTotal != null ? r.realityTotal : '未评'));
      lines.push('');
      lines.push('三、核心结论');
      lines.push(r.conclusion || '');
      lines.push('');
      if (r.riskReminders && r.riskReminders.length > 0) {
        lines.push('四、重点风险提醒');
        for (let i = 0; i < r.riskReminders.length; i++) {
          lines.push((i + 1) + '. ' + r.riskReminders[i].title + '：' + r.riskReminders[i].text);
        }
        lines.push('');
      }
    }
    lines.push('—— 本报告仅为自评参考，不构成职业、法律或医疗建议。');
    const content = lines.join('\n');
    try {
      wx.setClipboardData({
        data: content,
        success: function() {
          try { wx.showToast({ title: '报告已复制', icon: 'success' }); } catch (e) {}
        }
      });
    } catch (e) {}
  }
});
