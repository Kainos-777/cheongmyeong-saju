import type {
  ElementKey,
  Pillar,
  PillarInteraction,
  PillarKey,
  SajuResult,
  ShenshaItem,
} from '../types/saju';
import type { TenGodName } from './constants';
import {
  BRANCHES,
  ELEMENT_META,
  TEN_GOD_META,
} from './constants';

// ============================================================================
// 1. Nayeum (납음오행, 納音五行) — Complete 30-Pair / 60-Gapja Lookup
// ============================================================================

export interface NayeumInfo {
  nameKo: string;
  hanja: string;
  element: ElementKey;
  metaphor: string;
  trait: string;
}

export const NAYEUM_TABLE: readonly NayeumInfo[] = [
  {
    nameKo: '해중금',
    hanja: '海中金',
    element: 'metal',
    metaphor: '깊은 바다 품속에 고요히 잠든 순금과 진주',
    trait: '겉으로는 온화하고 신중하지만 내면에 단단한 품격과 잠재 가치를 간직해, 시간이 흐를수록 깊은 역량이 드러나는 대기만성 기질입니다.',
  },
  {
    nameKo: '노중화',
    hanja: '爐中火',
    element: 'fire',
    metaphor: '대장간 화로 안에서 원석을 벼려내는 응축된 불꽃',
    trait: '뚜렷한 목적의식과 뜨거운 집중력을 품어, 한 번 몰입한 분야에서 묵직하고 완성도 높은 결과물을 만들어냅니다.',
  },
  {
    nameKo: '대림목',
    hanja: '大林木',
    element: 'wood',
    metaphor: '너른 골짜기를 울창하게 채우는 큰 숲의 생명력',
    trait: '포용력과 스케일이 커 여러 사람을 아우르는 리더십이 돋보이며, 협업과 생태계를 키워가는 일에서 크게 빛납니다.',
  },
  {
    nameKo: '노방토',
    hanja: '路傍土',
    element: 'earth',
    metaphor: '수많은 이의 발걸음을 품고 길을 열어주는 너른 대지',
    trait: '현실 감각과 친화력이 뛰어나 다양한 사람과 정보를 연결하며, 일상의 실용적 가치를 단단하게 다지는 힘이 있습니다.',
  },
  {
    nameKo: '검봉금',
    hanja: '劍鋒金',
    element: 'metal',
    metaphor: '정교하게 단련되어 빛나는 명검의 예리한 칼날',
    trait: '판단이 명쾌하고 결단력이 강해 복잡한 문제를 단숨에 정리하며, 전문 기술과 원칙이 요구되는 무대에서 독보적입니다.',
  },
  {
    nameKo: '산두화',
    hanja: '山頭火',
    element: 'fire',
    metaphor: '산봉우리 능선 위로 번지는 찬란한 저녁 노을과 봉화',
    trait: '시야가 높고 이상과 감각이 화려해 사람들의 시선을 모으며, 영감과 비전을 선도하는 크리에이티브 영역에 강합니다.',
  },
  {
    nameKo: '간하수',
    hanja: '澗下水',
    element: 'water',
    metaphor: '깊은 산골짜기 바위 틈을 맑게 흐르는 청정한 계곡물',
    trait: '순수한 탐구심과 유연한 적응력을 지녀 조용히 자신의 길을 파고들며, 섬세한 감성과 지적인 통찰이 뛰어납니다.',
  },
  {
    nameKo: '성두토',
    hanja: '城頭土',
    element: 'earth',
    metaphor: '높은 성벽을 이루며 오랜 세월을 지켜내는 견고한 요새의 흙',
    trait: '주관이 뚜렷하고 책임감이 강해 한 번 맡은 영역을 끝까지 수호하며, 흔들리지 않는 기반과 신뢰를 구축합니다.',
  },
  {
    nameKo: '백랍금',
    hanja: '白蠟金',
    element: 'metal',
    metaphor: '부드럽고 정갈한 빛깔로 빚어진 세공용 순백의 금속',
    trait: '유연하면서도 세련된 심미안을 지녀 타인과 조화를 이루되 자기만의 색깔과 품위를 정교하게 완성해 갑니다.',
  },
  {
    nameKo: '양류목',
    hanja: '楊柳木',
    element: 'wood',
    metaphor: '강바람에 우아하게 흔들리며 물가를 지키는 수양버들',
    trait: '강압보다 유연함과 센스로 상황을 풀어가는 외유내강형이며, 예술적 감수성과 인간적 매력이 풍부합니다.',
  },
  {
    nameKo: '천중수',
    hanja: '泉中水',
    element: 'water',
    metaphor: '마르지 않는 깊은 우물에서 맑게 솟아오르는 샘물',
    trait: '겉은 차분해 보여도 내면에서 아이디어와 지혜가 끊이지 않아, 콘텐츠·기획·연구처럼 샘을 길어 올리는 일에 능합니다.',
  },
  {
    nameKo: '옥상토',
    hanja: '屋上土',
    element: 'earth',
    metaphor: '지붕 위에서 비바람을 막아주며 하늘과 맞닿은 기와와 흙',
    trait: '안목이 높고 격식을 중시하며, 이상을 현실의 구조물 위에 안전하게 안착시키는 균형 감각이 탁월합니다.',
  },
  {
    nameKo: '벽력화',
    hanja: '霹靂火',
    element: 'fire',
    metaphor: '먹구름을 가르며 대지를 깨우는 강렬한 번개와 우레의 불빛',
    trait: '순간적인 직관력과 돌파력이 압도적이어서 정체된 판을 단숨에 전환시키며, 혁신적인 변화의 촉매 역할을 합니다.',
  },
  {
    nameKo: '송백목',
    hanja: '松柏木',
    element: 'wood',
    metaphor: '찬 서리와 눈 속에서도 푸름을 잃지 않는 소나무와 잣나무',
    trait: '절개와 인내심이 깊어 외부 유행에 쉽게 흔들리지 않으며, 시간이 갈수록 신뢰와 존재감이 더욱 묵직해집니다.',
  },
  {
    nameKo: '장류수',
    hanja: '長流水',
    element: 'water',
    metaphor: '굽이치며 먼 바다를 향해 멈춤 없이 뻗어나가는 긴 강물',
    trait: '흐름을 읽는 장기적 안목과 꾸준한 추진력을 겸비해, 거대한 프로젝트나 시대적 변화를 길게 내다보며 이끌어갑니다.',
  },
  {
    nameKo: '사중금',
    hanja: '沙中金',
    element: 'metal',
    metaphor: '강변 모래 속에 숨어 씻겨 나올 때 비로소 빛나는 사금',
    trait: '꾸밈없는 성실함 속에 높은 가치가 숨어 있어, 실전 경험과 수련이 쌓일수록 진가가 선명하게 드러납니다.',
  },
  {
    nameKo: '산하화',
    hanja: '山下火',
    element: 'fire',
    metaphor: '산 아래 마을과 숲을 따스하게 비추는 석양과 모닥불의 온기',
    trait: '화려함을 앞세우기보다 가까운 이들에게 온기와 영감을 건네는 타입으로, 성숙한 매력과 섬세한 표현력을 갖췄습니다.',
  },
  {
    nameKo: '평지목',
    hanja: '平地木',
    element: 'wood',
    metaphor: '넓은 평야 위에서 햇살을 고르게 받으며 자라는 반듯한 거목',
    trait: '편향되지 않은 상식과 건강한 성장 에너지를 지녀, 안정된 기반 위에서 단계적으로 큰 성취를 일궈냅니다.',
  },
  {
    nameKo: '벽상토',
    hanja: '壁上土',
    element: 'earth',
    metaphor: '집 안팎을 단정히 감싸 보호하고 품격을 세우는 담벼락의 흙',
    trait: '질서와 보호 본능, 디테일한 마감 감각이 뛰어나 조직이나 가족의 든든한 울타리가 되며 안정감을 선물합니다.',
  },
  {
    nameKo: '금박금',
    hanja: '金箔金',
    element: 'metal',
    metaphor: '종이보다 얇게 펴서 건축과 예술품에 광채를 더하는 순금박',
    trait: '감각이 섬세하고 표현이 수려해 브랜딩·디자인·문화 예술처럼 사물의 가치를 화려하고 품격 있게 돋보이게 합니다.',
  },
  {
    nameKo: '복등화',
    hanja: '覆燈火',
    element: 'fire',
    metaphor: '고즈넉한 밤 서재의 책상을 은은하고 오래 비추는 호롱불',
    trait: '요란하지 않지만 깊은 사유와 지적 탐구를 밝히는 힘을 지녀, 학문·연구·전문 창작에서 잔잔하고 긴 저력을 발휘합니다.',
  },
  {
    nameKo: '천하수',
    hanja: '天河水',
    element: 'water',
    metaphor: '은하수와 구름에서 내려 대지를 고르게 적시는 하늘의 단비',
    trait: '시야가 넓고 이타적 감수성이 풍부해 많은 사람에게 필요한 해법과 위로를 전하며, 스케일 큰 이상을 품습니다.',
  },
  {
    nameKo: '대역토',
    hanja: '大驛土',
    element: 'earth',
    metaphor: '큰길과 역참이 교차하며 사방의 물자와 소식이 모이는 넓은 땅',
    trait: '포용 범위가 넓고 다양한 분야를 하나로 엮는 플랫폼적 역량이 뛰어나, 큰 조직이나 유통·커뮤니티의 중심축에 어울립니다.',
  },
  {
    nameKo: '차천금',
    hanja: '釵釧金',
    element: 'metal',
    metaphor: '정교한 세공으로 빛을 발하는 금비녀와 팔찌의 장신구 금',
    trait: '섬세한 미적 취향과 품위를 타고나 사소한 디테일에서도 품격을 살리며, 사람들과의 우아한 교류 속에서 빛납니다.',
  },
  {
    nameKo: '상자목',
    hanja: '桑柘木',
    element: 'wood',
    metaphor: '비단과 활의 재료가 되어 쓰임새가 깊은 뽕나무와 산뽕나무',
    trait: '겉멋보다 실질적 기여와 쓰임새를 중시하는 장인 기질로, 생활과 산업에 꼭 필요한 실용적 가치를 빚어냅니다.',
  },
  {
    nameKo: '대계수',
    hanja: '大溪水',
    element: 'water',
    metaphor: '거친 여울과 계곡을 힘차게 뚫고 흘러내리는 큰 시냇물',
    trait: '도전 정신과 활력이 넘쳐 정체된 환경을 스스로 뚫고 나가며, 역동적인 변화 속에서 오히려 맑고 강한 힘을 얻습니다.',
  },
  {
    nameKo: '사중토',
    hanja: '沙中土',
    element: 'earth',
    metaphor: '흐르는 물결을 품고도 형태를 유연하게 바꾸는 강변의 모래흙',
    trait: '고정관념에 얽매이지 않는 유연함과 실리 감각이 있어, 변화가 빠른 환경에서도 균형을 잃지 않고 실속을 챙깁니다.',
  },
  {
    nameKo: '천상화',
    hanja: '天上火',
    element: 'fire',
    metaphor: '구름 위 높은 하늘에서 온 세상을 밝히는 태양과 한낮의 광채',
    trait: '공정하고 당당한 기상과 밝은 카리스마가 돋보여 어디서나 중심 역할을 맡기 쉬우며, 큰 무대에서 명예와 영향력을 펼칩니다.',
  },
  {
    nameKo: '석류목',
    hanja: '石榴木',
    element: 'wood',
    metaphor: '단단한 바위 틈에서도 붉은 열매를 가득 맺는 석류나무',
    trait: '어려운 조건을 오히려 결실의 밑거름으로 삼는 강인한 생명력과 알찬 실속을 지녀, 시간이 지날수록 풍성한 성과를 거둡니다.',
  },
  {
    nameKo: '대해수',
    hanja: '大海水',
    element: 'water',
    metaphor: '모든 강물을 받아들이며 끝없이 펼쳐진 깊고 광활한 큰 바다',
    trait: '그릇이 크고 포용력이 깊어 사소한 이해득실에 흔들리지 않으며, 굵직한 변화와 글로벌한 무대를 아우르는 거인의 기상을 지닙니다.',
  },
];

const UNKNOWN_NAYEUM: NayeumInfo = {
  nameKo: '미상',
  hanja: '未詳',
  element: 'earth',
  metaphor: '아직 열리지 않은 시간의 여백',
  trait: '출생 시각이나 간지 정보가 확정되지 않아 납음오행을 비워 둔 상태입니다.',
};

/**
 * Convert (stemIndex, branchIndex) to canonical 0..59 index in the 60-Gapja cycle.
 * Returns -1 when either index is negative/invalid or parity mismatches.
 */
export function getGapjaIndex(stemIndex: number, branchIndex: number): number {
  if (
    !Number.isFinite(stemIndex) ||
    !Number.isFinite(branchIndex) ||
    stemIndex < 0 ||
    branchIndex < 0
  ) {
    return -1;
  }
  const s = ((Math.trunc(stemIndex) % 10) + 10) % 10;
  const b = ((Math.trunc(branchIndex) % 12) + 12) % 12;
  if (s % 2 !== b % 2) {
    return -1;
  }
  return (6 * s - 5 * b + 60) % 60;
}

/**
 * Retrieve authentic Nayeum (납음오행) from (stemIndex, branchIndex).
 * Gracefully handles unknown indices (< 0) or invalid pairings.
 */
export function getNayeum(stemIndex: number, branchIndex: number): NayeumInfo {
  const gapjaIndex = getGapjaIndex(stemIndex, branchIndex);
  if (gapjaIndex < 0) {
    return { ...UNKNOWN_NAYEUM };
  }
  const pairIndex = Math.floor(gapjaIndex / 2);
  return { ...NAYEUM_TABLE[pairIndex] };
}

function getPillarNayeumOrNull(pillar: Pillar): NayeumInfo | null {
  if (
    pillar.isUnknown ||
    pillar.stem.index < 0 ||
    pillar.branch.index < 0
  ) {
    return null;
  }
  return getNayeum(pillar.stem.index, pillar.branch.index);
}

// ============================================================================
// 2. Gongmang (공망, 空亡) — Authentic 6-Xun (육갑순) Analysis
// ============================================================================

export interface GongmangInfo {
  xunName: string;
  branches: [string, string];
  branchHanja: [string, string];
  branchIndices: [number, number];
}

export interface GongmangPillarDetail {
  pillar: Exclude<PillarKey, 'day'>;
  pillarLabel: string;
  branchHangul: string;
  branchHanja: string;
  isRelievedByInteraction: boolean;
  interpretation: string;
}

export interface GongmangAnalysis extends GongmangInfo {
  affectedPillars: Exclude<PillarKey, 'day'>[];
  affectedDetails: GongmangPillarDetail[];
  relievedPillars: Exclude<PillarKey, 'day'>[];
  summary: string;
  modernAdvice: string;
}

interface XunGongmangEntry {
  xunName: string;
  branchIndices: [number, number];
}

const SIX_XUN_TABLE: readonly XunGongmangEntry[] = [
  { xunName: '갑자순', branchIndices: [10, 11] }, // 술·해
  { xunName: '갑술순', branchIndices: [8, 9] },   // 신·유
  { xunName: '갑신순', branchIndices: [6, 7] },   // 오·미
  { xunName: '갑오순', branchIndices: [4, 5] },   // 진·사
  { xunName: '갑진순', branchIndices: [2, 3] },   // 인·묘
  { xunName: '갑인순', branchIndices: [0, 1] },   // 자·축
];

/**
 * Compute authentic 6-Xun Gongmang (공망) from Day Pillar 60-Gapja index (0..59).
 */
export function getGongmang(dayGapjaIndex: number): GongmangInfo {
  const normalized = Number.isFinite(dayGapjaIndex)
    ? ((Math.trunc(dayGapjaIndex) % 60) + 60) % 60
    : 0;
  const xunIdx = Math.floor(normalized / 10);
  const entry = SIX_XUN_TABLE[xunIdx];
  const [idx1, idx2] = entry.branchIndices;
  const b1 = BRANCHES[idx1];
  const b2 = BRANCHES[idx2];

  return {
    xunName: entry.xunName,
    branches: [b1.hangul, b2.hangul],
    branchHanja: [b1.hanja, b2.hanja],
    branchIndices: [idx1, idx2],
  };
}

const GONGMANG_PILLAR_META: Record<
  Exclude<PillarKey, 'day'>,
  { label: string; baseDesc: string; relievedDesc: string }
> = {
  year: {
    label: '년지',
    baseDesc:
      '성장 배경이나 가문의 관습에 얽매이지 않고, 스스로 새로운 삶의 기준을 세우는 독립적인 출발선입니다. 물려받은 틀보다 직접 개척한 무대에서 정체성이 뚜렷해집니다.',
    relievedDesc:
      '년지의 공망 기운이 사주 내 합·충 작용으로 풀려(해공), 독립적인 시야를 유지하면서도 현실적인 배경과 자원을 유연하게 활용합니다.',
  },
  month: {
    label: '월지',
    baseDesc:
      '정형화된 직장 규율이나 형식적 직함보다, 기획·창작·연구·전문직처럼 자율성과 아이디어가 존중되는 비정형 환경에서 재능이 크게 깨어납니다.',
    relievedDesc:
      '사회궁인 월지의 공망이 합 또는 충을 만나 현실과 연결되면서(해공), 독창적인 발상을 실제 조직과 시장의 성과로 번역하는 힘이 강해집니다.',
  },
  hour: {
    label: '시지',
    baseDesc:
      '결과물이나 말년의 성취를 단순한 소유에만 묶어두지 않고, 철학·예술·지식 전수·멘토링처럼 가치 있는 무형 자산으로 남기려는 지향이 강합니다.',
    relievedDesc:
      '시지의 공망이 다른 지지와의 합·충 작용으로 살아나(해공), 늦게까지 새로운 프로젝트를 기획하고 실행하는 활력이 유지됩니다.',
  },
};

function isPillarRelievedFromGongmang(
  pillarKey: Exclude<PillarKey, 'day'>,
  interactions: PillarInteraction[]
): boolean {
  const reliefTypes = new Set<PillarInteraction['type']>([
    '지지육합',
    '삼합',
    '방합',
    '지지충',
  ]);
  return interactions.some(
    (item) => reliefTypes.has(item.type) && item.pillars.includes(pillarKey)
  );
}

function analyzeGongmang(
  result: SajuResult,
  dayGapjaIndex: number
): GongmangAnalysis {
  const base = getGongmang(dayGapjaIndex);
  const gongmangSet = new Set<number>(base.branchIndices);
  const candidateKeys: Exclude<PillarKey, 'day'>[] = ['year', 'month'];
  if (!result.pillars.hour.isUnknown && !result.input.unknownTime) {
    candidateKeys.push('hour');
  }

  const affectedPillars: Exclude<PillarKey, 'day'>[] = [];
  const relievedPillars: Exclude<PillarKey, 'day'>[] = [];
  const affectedDetails: GongmangPillarDetail[] = [];

  for (const key of candidateKeys) {
    const p = result.pillars[key];
    if (gongmangSet.has(p.branch.index)) {
      affectedPillars.push(key);
      const relieved = isPillarRelievedFromGongmang(key, result.interactions);
      if (relieved) relievedPillars.push(key);
      const meta = GONGMANG_PILLAR_META[key];
      affectedDetails.push({
        pillar: key,
        pillarLabel: meta.label,
        branchHangul: p.branch.hangul,
        branchHanja: p.branch.hanja,
        isRelievedByInteraction: relieved,
        interpretation: relieved ? meta.relievedDesc : meta.baseDesc,
      });
    }
  }

  const branchPairText = `${base.branches[0]}(${base.branchHanja[0]})·${base.branches[1]}(${base.branchHanja[1]})`;
  const unknownNote =
    result.pillars.hour.isUnknown || result.input.unknownTime
      ? ' (시주는 시간 미상으로 제외)'
      : '';

  let summary: string;
  let modernAdvice: string;

  if (affectedDetails.length === 0) {
    summary = `${base.xunName} 기준 공망은 ${branchPairText}이며, 활성 기둥 중 공망에 해당하는 자리가 없습니다${unknownNote}. 생각과 현실 실행 사이의 누수가 적어 목표를 실제 결과물로 묶어내는 밀도가 안정적입니다.`;
    modernAdvice =
      '공망이 비켜간 명식은 꽉 찬 8칸의 설계도처럼 현실감이 탄탄합니다. 다만 빈틈없이 채우려다 시야가 좁아질 수 있으니, 의도적으로 여유 시간과 새로운 실험의 여백을 남겨두면 더 멀리 갑니다.';
  } else {
    const labels = affectedDetails
      .map((d) => `${d.pillarLabel}(${d.branchHangul})`)
      .join(', ');
    const hasRelief = relievedPillars.length > 0;
    summary = `${base.xunName} 기준 공망(${branchPairText})이 ${labels}에 자리합니다${unknownNote}. 공망은 흉함이 아니라 세속적 집착을 덜어낸 '창의적 여백'으로, 기존 관습 밖에서 자기만의 해법을 찾을 때 오히려 강점이 됩니다.${hasRelief ? ' 특히 합·충으로 공망이 풀리는 자리가 있어 영감을 현실 성과로 전환할 통로도 열려 있습니다.' : ''}`;
    modernAdvice =
      '공망에 놓인 영역에서는 남들과 똑같은 성공 공식에 억지로 맞추려 하면 허무감이 들기 쉽습니다. 대신 본인의 전문성, 독창적 콘셉트, 비정형 커리어 모델처럼 자유도가 높은 방식으로 접근하면 비워진 공간이 오히려 큰 기회로 채워집니다.';
  }

  return {
    ...base,
    affectedPillars,
    affectedDetails,
    relievedPillars,
    summary,
    modernAdvice,
  };
}

// ============================================================================
// 3. Johu (조후, 調候 · 계절 한난조습)
// ============================================================================

export interface JohuAnalysis {
  seasonLabel: string;
  climateSummary: string;
  balancingHint: string;
  supplementElement: ElementKey;
}

interface MonthClimateProfile {
  seasonKo: '봄' | '여름' | '가을' | '겨울';
  seasonLabel: string;
  climateDesc: string;
  preferredJohu: ElementKey;
  secondaryJohu: ElementKey;
}

const MONTH_CLIMATE_TABLE: Record<number, MonthClimateProfile> = {
  2: {
    seasonKo: '봄',
    seasonLabel: '봄 · 초봄 (인월 · 寅月)',
    climateDesc:
      '입춘 이후 봄기운이 시작되지만 아직 겨울의 차가운 여한(餘寒)이 남아 있어, 땅을 녹이는 온기와 물기 균형이 중요한 때입니다.',
    preferredJohu: 'fire',
    secondaryJohu: 'water',
  },
  3: {
    seasonKo: '봄',
    seasonLabel: '봄 · 한봄 (묘월 · 卯月)',
    climateDesc:
      '목(木)의 생발 기운이 가장 왕성하게 뻗어 오르는 온화한 봄으로, 뻗어나가는 에너지를 꽃피울 햇살과 수분의 조화가 핵심입니다.',
    preferredJohu: 'fire',
    secondaryJohu: 'water',
  },
  4: {
    seasonKo: '봄',
    seasonLabel: '봄 · 늦봄 (진월 · 辰月)',
    climateDesc:
      '따뜻한 기운과 습기를 머금은 비옥한 습토(濕土) 계절로, 뭉치기 쉬운 습기를 소통시키고 생기를 틔우는 조율이 중요합니다.',
    preferredJohu: 'wood',
    secondaryJohu: 'fire',
  },
  5: {
    seasonKo: '여름',
    seasonLabel: '여름 · 초여름 (사월 · 巳月)',
    climateDesc:
      '양기와 열기가 본격적으로 치솟기 시작해 기운이 건조해지기 쉬우므로, 열기를 다스리는 청량한 수분과 조율의 기운이 필요합니다.',
    preferredJohu: 'water',
    secondaryJohu: 'metal',
  },
  6: {
    seasonKo: '여름',
    seasonLabel: '여름 · 한여름 (오월 · 午月)',
    climateDesc:
      '한낮의 태양처럼 화기(火氣)가 정점에 달한 염천(炎天)의 계절로, 과열을 식히고 마르지 않게 윤택함을 채우는 수(水)의 조후가 최우선입니다.',
    preferredJohu: 'water',
    secondaryJohu: 'metal',
  },
  7: {
    seasonKo: '여름',
    seasonLabel: '여름 · 늦여름 (미월 · 未月)',
    climateDesc:
      '한여름의 열기와 메마른 흙 기운이 겹치는 조토(燥土) 계절로, 마른 대지에 단비를 내리고 열기를 빼주는 수분 공급이 관건입니다.',
    preferredJohu: 'water',
    secondaryJohu: 'metal',
  },
  8: {
    seasonKo: '가을',
    seasonLabel: '가을 · 초가을 (신월 · 申月)',
    climateDesc:
      '여름의 열기가 꺾이고 서늘한 금(金)의 기운이 맑게 일어나는 환절기로, 차가워지는 기운을 온화하게 다듬거나 물길을 터주는 균형이 중요합니다.',
    preferredJohu: 'fire',
    secondaryJohu: 'water',
  },
  9: {
    seasonKo: '가을',
    seasonLabel: '가을 · 한가을 (유월 · 酉月)',
    climateDesc:
      '가을의 맑고 단단한 숙살지기(肅殺之氣)가 절정에 이른 청량한 계절로, 서늘함이 지나쳐 굳어지지 않도록 온기와 유동성을 보태야 합니다.',
    preferredJohu: 'fire',
    secondaryJohu: 'water',
  },
  10: {
    seasonKo: '가을',
    seasonLabel: '가을 · 늦가을 (술월 · 戌月)',
    climateDesc:
      '찬 서리가 내리며 메마르고 단단해지는 조토(燥土)의 계절로, 겨울을 앞두고 온기를 지키면서 건조함을 풀어주는 윤활유가 필요합니다.',
    preferredJohu: 'water',
    secondaryJohu: 'wood',
  },
  11: {
    seasonKo: '겨울',
    seasonLabel: '겨울 · 초겨울 (해월 · 亥月)',
    climateDesc:
      '차가운 수기(水氣)가 본격적으로 깊어지며 온기가 움츠러드는 시기로, 얼어붙지 않게 온도를 높여주는 화(火)의 조후가 핵심입니다.',
    preferredJohu: 'fire',
    secondaryJohu: 'earth',
  },
  0: {
    seasonKo: '겨울',
    seasonLabel: '겨울 · 한겨울 (자월 · 子月)',
    climateDesc:
      '일 년 중 한기(寒氣)와 물 기운이 가장 깊고 차가운 극한(極寒)의 시기로, 얼어붙은 흐름에 온기와 활력을 불어넣는 따뜻한 불빛이 가장 귀합니다.',
    preferredJohu: 'fire',
    secondaryJohu: 'wood',
  },
  1: {
    seasonKo: '겨울',
    seasonLabel: '겨울 · 늦겨울 (축월 · 丑月)',
    climateDesc:
      '꽁꽁 언 겨울 대지(凍土) 속에 새봄의 싹을 품고 있는 한습(寒濕)한 계절로, 언 땅을 서서히 녹여 봄을 맞이할 따스한 온기가 필수적입니다.',
    preferredJohu: 'fire',
    secondaryJohu: 'wood',
  },
};

const DAY_MASTER_NATURE: Record<ElementKey, string> = {
  wood: '생명력과 성장을 뻗어가는 나무(木) 일간',
  fire: '빛과 열정으로 주변을 밝히는 불(火) 일간',
  earth: '중심을 잡고 만물을 품어내는 대지(土) 일간',
  metal: '단단한 원칙으로 가치를 벼려내는 쇠(金) 일간',
  water: '유연한 지혜로 세상과 소통하는 물(水) 일간',
};

const JOHU_ACTION_HINTS: Record<ElementKey, string> = {
  wood: '목(木)의 생기와 확장력을 보태기 위해 아침 햇살 산책, 식물·원목 인테리어, 청록·에메랄드 컬러, 새로운 기획과 학습 루틴을 가까이 두면 흐름이 한결 부드럽게 풀립니다.',
  fire: '화(火)의 온기와 발산 에너지를 채우기 위해 충분한 일광욕, 유산소 운동으로 체온 높이기, 따뜻한 조명과 코랄·오렌지 포인트, 적극적인 발표와 표현 활동을 늘려보세요.',
  earth: '토(土)의 안정감과 중심축을 세우기 위해 규칙적인 식사·수면 리듬, 도자기·테라코타·앰버 톤 소품, 일정 관리 루틴으로 흩어지기 쉬운 에너지를 단단히 묶어주는 것이 좋습니다.',
  metal: '금(金)의 정제력과 맑은 결단을 보태기 위해 공간 미니멀리즘, 호흡기 중심의 심호흡·스트레칭, 실버·아이보리 톤과 깔끔한 문서화·기준 설정이 큰 힘이 됩니다.',
  water: '수(水)의 청량한 순환과 여유를 채우기 위해 충분한 수분 섭취, 반신욕·수영, 코발트·인디고 컬러, 복잡한 생각을 비우는 명상과 유연한 휴식 타이밍이 조후 균형에 좋습니다.',
};

function analyzeJohu(result: SajuResult): JohuAnalysis {
  const monthIdx = ((result.pillars.month.branch.index % 12) + 12) % 12;
  const profile = MONTH_CLIMATE_TABLE[monthIdx];
  const dmEl = result.dayMaster.element;
  const pctMap: Record<ElementKey, number> = {
    wood: 0,
    fire: 0,
    earth: 0,
    metal: 0,
    water: 0,
  };
  for (const score of result.elements) {
    pctMap[score.element] = score.percentage;
  }

  let supplementElement: ElementKey = profile.preferredJohu;
  let seasonalBalanceNote: string;

  if (profile.seasonKo === '겨울') {
    if (pctMap.fire >= 34) {
      supplementElement =
        result.yongshin.primary === 'fire'
          ? profile.secondaryJohu
          : result.yongshin.primary;
      seasonalBalanceNote =
        '겨울생이지만 명식 내에 화(火)의 온기가 이미 적정 수준 이상으로 받쳐주고 있어, 한기에 크게 눌리지 않고 용신 기운을 통해 순환을 여는 편이 유리합니다.';
    } else {
      supplementElement = 'fire';
      seasonalBalanceNote =
        pctMap.fire <= 12
          ? '명식 내 화(火) 비중이 낮아 한기가 강하게 느껴지기 쉬우므로, 무엇보다 따뜻한 화(火)의 온기를 보충해 기운을 데우는 것이 시급합니다.'
          : '계절의 냉기를 누그러뜨리고 잠재된 재능이 밖으로 피어나려면 따뜻한 화(火)의 조후 기운이 지속적으로 뒷받침되어야 합니다.';
    }
  } else if (profile.seasonKo === '여름') {
    if (pctMap.water >= 34) {
      supplementElement =
        result.yongshin.primary === 'water'
          ? profile.secondaryJohu
          : result.yongshin.primary;
      seasonalBalanceNote =
        '여름생이지만 명식 내에 수(水) 기운이 이미 넉넉히 자리해 과열을 막아주고 있으므로, 핵심 용신과 함께 균형을 세밀히 조율하는 편이 좋습니다.';
    } else {
      supplementElement = 'water';
      seasonalBalanceNote =
        pctMap.water <= 12
          ? '명식 내 수(水)의 비중이 부족해 열기와 조급함이 뭉치기 쉬우므로, 청량한 수(水) 기운으로 식히고 적셔주는 조후가 가장 중요합니다.'
          : '여름의 왕성한 열기가 소모로 이어지지 않고 지혜로운 성과로 응축되려면 맑은 수(水) 기운의 완충 작용이 꼭 필요합니다.';
    }
  } else if (profile.seasonKo === '봄') {
    if (monthIdx === 2 && pctMap.fire < 25) {
      supplementElement = 'fire';
      seasonalBalanceNote =
        '초봄 인월의 잔여 한기를 걷어내고 싹을 피워 올리기 위해 따뜻한 화(火)의 조후가 용신과 함께 중요한 역할을 합니다.';
    } else if (monthIdx === 4 && pctMap.earth >= 28) {
      supplementElement = pctMap.wood < 28 ? 'wood' : result.yongshin.primary;
      seasonalBalanceNote =
        '늦봄 진월의 습토 기운이 두터워 기운이 무거워지기 쉬우므로, 소통을 여는 목(木) 또는 용신 기운으로 활력을 틔워주는 것이 좋습니다.';
    } else {
      supplementElement = result.yongshin.primary;
      seasonalBalanceNote =
        '계절의 기후가 극단적이지 않고 온화해, 명식의 강약 균형을 잡아주는 핵심 용신 오행을 중심으로 조율할 때 가장 편안한 조후가 완성됩니다.';
    }
  } else {
    // 가을 (신·유·술)
    if (monthIdx === 10 && pctMap.water < 20) {
      supplementElement = 'water';
      seasonalBalanceNote =
        '늦가을 술월의 건조한 기운이 강해지기 쉬우므로, 메마름을 적시고 유연성을 회복해 주는 수(水) 기운의 보충이 빛을 발합니다.';
    } else if ((monthIdx === 8 || monthIdx === 9) && pctMap.fire < 18) {
      supplementElement = 'fire';
      seasonalBalanceNote =
        '서늘한 가을 금기(金氣)가 강해 긴장도가 높아지기 쉬워, 온화한 화(火)의 온기를 살짝 더해주면 냉철함이 따뜻한 매력으로 승화됩니다.';
    } else {
      supplementElement = result.yongshin.primary;
      seasonalBalanceNote =
        '청량한 가을 기운과 명식의 오행이 무리 없이 맞물려 있어, 핵심 용신 기운을 중심으로 한난조습을 미세 조정하면 안정감이 높아집니다.';
    }
  }

  const yongMeta = ELEMENT_META[result.yongshin.primary];
  const suppMeta = ELEMENT_META[supplementElement];
  const yongNote =
    supplementElement === result.yongshin.primary
      ? `핵심 용신인 ${yongMeta.labelKo}(${yongMeta.labelHanja})과 조후 보완 기운이 일치하여, 이 오행을 채울수록 계절 밸런스와 운의 흐름이 동시에 트입니다.`
      : `기후 조후의 핵심은 ${suppMeta.labelKo}(${suppMeta.labelHanja})이며, 명식 강약을 조율하는 용신인 ${yongMeta.labelKo}(${yongMeta.labelHanja})과 함께 균형을 맞출 때 시너지가 큽니다.`;

  return {
    seasonLabel: profile.seasonLabel,
    climateSummary: `${DAY_MASTER_NATURE[dmEl]}이 ${profile.seasonLabel}에 태어난 명식입니다. ${profile.climateDesc} ${seasonalBalanceNote}`,
    balancingHint: `${yongNote} ${JOHU_ACTION_HINTS[supplementElement]}`,
    supplementElement,
  };
}

// ============================================================================
// 4. Structural Pattern & Shensha Synthesis
// ============================================================================

export type TenGodGroup = '비겁' | '식상' | '재성' | '관성' | '인성';

export interface TenGodGroupScore {
  group: TenGodGroup;
  labelHanja: string;
  percentage: number;
  rawScore: number;
}

export interface SynthesizedShenshaItem {
  name: string;
  hanja: string;
  category: ShenshaItem['category'];
  pillar: PillarKey | 'chart';
  modernMeaning: string;
}

export interface StructuralShenshaSynthesis {
  dominantTenGodGroup: TenGodGroup;
  secondaryTenGodGroup: TenGodGroup;
  lackingTenGodGroup: TenGodGroup;
  tenGodGroupScores: TenGodGroupScore[];
  structuralHeadline: string;
  lifestyleAdvice: string;
  careerAdvice: string;
  topShensha: SynthesizedShenshaItem[];
  shenshaSummary: string;
}

const TEN_GOD_GROUP_ORDER: TenGodGroup[] = [
  '비겁',
  '식상',
  '재성',
  '관성',
  '인성',
];

const TEN_GOD_GROUP_META: Record<
  TenGodGroup,
  {
    hanja: string;
    archetype: string;
    careerAdvice: string;
    lifestyleAdvice: string;
  }
> = {
  비겁: {
    hanja: '比劫',
    archetype: '자율 개척과 연대의 주체적 드라이버',
    careerAdvice:
      '수직적 지시만 따르는 환경보다 독립 브랜드 운영, 스타트업 창업, 동업·커뮤니티 리드처럼 내 이름과 주관이 직접 반영되는 일에서 폭발적인 실행력을 발휘합니다.',
    lifestyleAdvice:
      '스스로 세운 루틴과 경쟁심 있는 운동·취미가 활력을 줍니다. 가까운 동료와 성과를 나눌 때 역할과 경계를 명확히 하면 관계와 실리를 모두 지킬 수 있습니다.',
  },
  식상: {
    hanja: '食傷',
    archetype: '생각을 작품과 콘텐츠로 빚어내는 크리에이터',
    careerAdvice:
      '디자인, 콘텐츠 기획, R&D, 브랜딩, 강의, 소프트웨어·제품 제작처럼 무언가를 새롭게 표현하고 만들어내는 직무에서 독보적인 존재감을 드러냅니다.',
    lifestyleAdvice:
      '머릿속 아이디어를 글·스케치·프로토타입 등 작은 결과물로 매일 꺼내 놓는 습관이 스트레스를 해소하고 행운을 부릅니다. 충분한 수면과 취미 창작 시간을 확보하세요.',
  },
  재성: {
    hanja: '財星',
    archetype: '아이디어를 현실의 가치와 성과로 연결하는 실용 프로듀서',
    careerAdvice:
      '프로덕트 매니지먼트, 비즈니스 전략, 커머스, 자산·재무 운용, 공간·서비스 최적화처럼 숫자와 고객의 니즈를 정확히 연결해 결과를 맺는 분야에 강합니다.',
    lifestyleAdvice:
      '눈에 보이는 목표와 체계적인 자산·시간 관리가 안정감을 줍니다. 일과 소유에 치우쳐 지치지 않도록 정기적인 여가와 자연 속 휴식을 일정에 미리 넣어두세요.',
  },
  관성: {
    hanja: '官星',
    archetype: '복잡한 판에 질서와 품격을 세우는 시스템 아키텍트',
    careerAdvice:
      '조직 매니지먼트, 엔터프라이즈·공공 전략, 법무·거버넌스, 품질 디렉팅처럼 기준을 세우고 대외 신뢰를 책임지는 리더십 포지션에서 명예와 성취가 큽니다.',
    lifestyleAdvice:
      '책임감이 강해 스스로에게 엄격해지기 쉬우므로, 완벽주의를 잠시 내려놓는 이완 루틴이 중요합니다. 신뢰할 수 있는 소수의 멘토·동료와 속내를 나누면 마음이 가벼워집니다.',
  },
  인성: {
    hanja: '印星',
    archetype: '깊은 사유와 학습으로 본질을 꿰뚫는 전략적 지성',
    careerAdvice:
      'UX 리서치, 정보 아키텍처, 데이터·AI 분석, 컨설팅, 저술, 교육·멘토링처럼 깊이 있는 지식 축적과 통찰이 부가가치가 되는 영역에서 오래 빛납니다.',
    lifestyleAdvice:
      '조용히 혼자 사색하고 배우는 시간이 에너지 충전의 핵심입니다. 다만 생각이 길어져 실행 타이밍을 놓치지 않도록 작은 데드라인과 가벼운 야외 산책을 병행하세요.',
  },
};

const SHENSHA_MODERN_GUIDE: Record<string, string> = {
  천을귀인:
    '결정적인 갈림길마다 든든한 조력자와 품격 있는 해법이 연결되는 귀인 시그널입니다. 평소에 진심 어린 신뢰 네트워크를 가꿔두면 위기 때마다 반전의 기회가 찾아옵니다.',
  문창귀인:
    '언어·기획·문서화·시험 운을 높여주는 지성 귀인입니다. 아이디어를 글·포트폴리오·발표 자료로 구조화해 남길수록 커리어의 몸값이 빠르게 올라갑니다.',
  학당귀인:
    '한 분야를 깊이 파고들어 전문가·스승 반열에 오르는 학문적 내공의 별입니다. 자격·학위·심화 리서치에 투자한 시간이 평생의 무기가 됩니다.',
  금여록:
    '품위 있는 생활 여건과 든든한 파트너 복을 상징하는 길성입니다. 좋은 취향과 단정한 자기 관리가 자연스럽게 안정적인 인연과 실익을 불러옵니다.',
  도화살:
    '사람들의 시선과 호감을 단숨에 사로잡는 매력·미감의 에너지입니다. 브랜딩, 디자인, 대외 커뮤니케이션, 퍼스널 브랜드 구축에 적극적으로 활용하면 강력한 자산이 됩니다.',
  역마살:
    '변화와 이동, 새로운 환경과의 접속 속에서 잠재력이 터지는 확장 에너지입니다. 글로벌 프로젝트, 출장, 멀티 도메인 경험, 트렌드 최전선에서 가장 생동감 있게 성장합니다.',
  화개살:
    '깊은 철학적 사유와 순수 예술성, 고독한 몰입에서 걸작을 길어 올리는 별입니다. 타인의 속도에 휩쓸리지 않는 나만의 서재와 전문 분야를 가질 때 빛납니다.',
  백호대살:
    '압도적인 집중력과 프로페셔널한 돌파력을 상징합니다. 위기가 닥칠수록 오히려 냉철하게 실력을 발휘하므로, 난이도 높은 전문직이나 핵심 과제 해결에서 두각을 나타냅니다.',
  괴강살:
    '강직한 카리스마와 총명한 결단력으로 큰 판을 주도하는 리더십 기운입니다. 분명한 원칙 아래 유연한 경청만 더하면 누구도 대체할 수 없는 디렉터로 성장합니다.',
  공망:
    '기존 틀에 매이지 않는 자유로운 상상력과 비정형 돌파구의 여백입니다. 남들이 정해 둔 궤도보다 독창적인 자신만의 포맷을 만들 때 오히려 큰 성취가 열립니다.',
  양인살:
    '칼날처럼 예리한 결단력과 승부사 기질입니다. 감정의 날을 타인이 아닌 정밀 기술·디자인 디렉팅·체력 단련과 자기 혁신에 쓰면 압도적인 프로페셔널리즘이 됩니다.',
  홍염살:
    '다정하고 세련된 감성 매력으로 사람 마음을 부드럽게 여는 기운입니다. 감성 스토리텔링, 고객 경험 설계, 대인 협상에서 자연스러운 설득력을 발휘합니다.',
  귀문관살:
    '남들이 포착하지 못하는 미세한 틈과 패턴을 감지하는 직관의 안테나입니다. 창의적 발상과 예술·리서치 영역에서 번뜩이는 아이디어의 원천이 됩니다.',
};

function computeTenGodGroupScores(result: SajuResult): TenGodGroupScore[] {
  const rawMap: Record<TenGodGroup, number> = {
    비겁: 0,
    식상: 0,
    재성: 0,
    관성: 0,
    인성: 0,
  };

  const activePillars: Pillar[] = [
    result.pillars.year,
    result.pillars.month,
    result.pillars.day,
  ];
  if (!result.pillars.hour.isUnknown && !result.input.unknownTime) {
    activePillars.push(result.pillars.hour);
  }

  for (const pillar of activePillars) {
    if (pillar.key !== 'day') {
      const stemMeta = TEN_GOD_META[pillar.stemTenGod as TenGodName];
      if (stemMeta) {
        rawMap[stemMeta.group] += 10;
      }
    }

    const branchWeight = pillar.key === 'month' ? 24 : 12;
    if (pillar.hiddenStemTenGods.length > 0) {
      for (const hs of pillar.hiddenStemTenGods) {
        const hsMeta = TEN_GOD_META[hs.tenGod as TenGodName];
        if (hsMeta) {
          rawMap[hsMeta.group] += branchWeight * hs.weight;
        }
      }
    } else {
      const branchMeta = TEN_GOD_META[pillar.branchTenGod as TenGodName];
      if (branchMeta) {
        rawMap[branchMeta.group] += branchWeight;
      }
    }
  }

  const totalRaw =
    TEN_GOD_GROUP_ORDER.reduce((sum, g) => sum + rawMap[g], 0) || 1;
  const rawPcts = TEN_GOD_GROUP_ORDER.map((g) => (rawMap[g] / totalRaw) * 100);
  const rounded = rawPcts.map((p) => Math.round(p));

  const pctSum = rounded.reduce((a, b) => a + b, 0);
  if (pctSum !== 100) {
    let maxIdx = 0;
    for (let i = 1; i < TEN_GOD_GROUP_ORDER.length; i++) {
      if (rawPcts[i] > rawPcts[maxIdx]) maxIdx = i;
    }
    rounded[maxIdx] += 100 - pctSum;
  }

  return TEN_GOD_GROUP_ORDER.map((group, idx) => ({
    group,
    labelHanja: TEN_GOD_GROUP_META[group].hanja,
    percentage: Math.max(0, rounded[idx]),
    rawScore: Math.round(rawMap[group] * 10) / 10,
  }));
}

function selectTopShensha(shenshaList: ShenshaItem[]): SynthesizedShenshaItem[] {
  const priorityWeight: Record<ShenshaItem['category'], number> = {
    길신: 0,
    중성: 1,
    흉살: 2,
  };
  const deduped = new Map<string, ShenshaItem>();
  for (const item of shenshaList) {
    if (!deduped.has(item.name)) {
      deduped.set(item.name, item);
    }
  }

  const sorted = Array.from(deduped.values()).sort(
    (a, b) => priorityWeight[a.category] - priorityWeight[b.category]
  );

  return sorted.slice(0, 4).map((item) => ({
    name: item.name,
    hanja: item.hanja,
    category: item.category,
    pillar: item.pillar,
    modernMeaning: SHENSHA_MODERN_GUIDE[item.name] ?? item.description,
  }));
}

function synthesizeStructureAndShensha(
  result: SajuResult
): StructuralShenshaSynthesis {
  const scores = computeTenGodGroupScores(result);
  const sortedByScore = [...scores].sort((a, b) => b.rawScore - a.rawScore);

  const dominantGroup = sortedByScore[0].group;
  const secondaryGroup = sortedByScore[1].group;
  const lackingGroup = sortedByScore[sortedByScore.length - 1].group;

  const domMeta = TEN_GOD_GROUP_META[dominantGroup];
  const secMeta = TEN_GOD_GROUP_META[secondaryGroup];
  const lackMeta = TEN_GOD_GROUP_META[lackingGroup];

  const topShensha = selectTopShensha(result.shensha);
  const topNames = topShensha.map((s) => `${s.name}(${s.hanja})`).join(' · ');

  const structuralHeadline = `${result.gyeokguk.name}(${result.gyeokguk.hanja}) 바탕 위에서 ${dominantGroup}(${domMeta.hanja} ${sortedByScore[0].percentage}%)과 ${secondaryGroup}(${secMeta.hanja} ${sortedByScore[1].percentage}%) 기운이 주도하는 '${domMeta.archetype}' 구조입니다.`;

  const shenshaHighlightClause =
    topShensha.length > 0
      ? ` 여기에 ${topShensha[0].name}의 성향이 더해져 실무에서 남다른 감도와 차별점을 만듭니다.`
      : '';

  const careerAdvice = `${domMeta.careerAdvice} 보조 축인 ${secondaryGroup}(${secMeta.hanja}) 역량을 결합하면 기획부터 마무리까지 균형 잡힌 경쟁력을 갖출 수 있습니다.${shenshaHighlightClause}`;

  const lifestyleAdvice = `${domMeta.lifestyleAdvice} 상대적으로 비중이 적은 ${lackingGroup}(${lackMeta.hanja} ${sortedByScore[sortedByScore.length - 1].percentage}%) 영역은 협업 파트너나 의식적인 작은 습관으로 보완할 때 일상의 피로가 크게 줄어듭니다.`;

  const shenshaSummary =
    topShensha.length > 0
      ? `핵심 신살로 ${topNames}이 포착됩니다. 신살은 길흉의 고정 낙인이 아니라 타고난 특수 재능과 주의 포인트를 알려주는 시그널로, 장점을 커리어와 관계 전략에 능동적으로 활용할수록 빛을 발합니다.`
      : '특정 신살의 편중 없이 사주 원국 자체의 오행과 십성 흐름이 담백하고 깔끔하게 작동하는 명식입니다.';

  return {
    dominantTenGodGroup: dominantGroup,
    secondaryTenGodGroup: secondaryGroup,
    lackingTenGodGroup: lackingGroup,
    tenGodGroupScores: scores,
    structuralHeadline,
    lifestyleAdvice,
    careerAdvice,
    topShensha,
    shenshaSummary,
  };
}

// ============================================================================
// 5. Complete Deep Analysis Entrypoint
// ============================================================================

export interface SajuDeepAnalysis {
  pillarNayeum: {
    year: NayeumInfo;
    month: NayeumInfo;
    day: NayeumInfo;
    hour: NayeumInfo | null;
  };
  gongmang: GongmangAnalysis;
  johu: JohuAnalysis;
  structuralSynthesis: StructuralShenshaSynthesis;
  executiveSummary: string;
}

/**
 * Compute comprehensive classical Korean Myeongri deep analysis
 * (납음오행, 육갑순 공망, 계절 조후, 십성·격국·신살 종합) from a SajuResult.
 */
export function computeSajuDeepAnalysis(result: SajuResult): SajuDeepAnalysis {
  const yearNayeum = getNayeum(
    result.pillars.year.stem.index,
    result.pillars.year.branch.index
  );
  const monthNayeum = getNayeum(
    result.pillars.month.stem.index,
    result.pillars.month.branch.index
  );
  const dayNayeum = getNayeum(
    result.pillars.day.stem.index,
    result.pillars.day.branch.index
  );
  const hourNayeum = getPillarNayeumOrNull(result.pillars.hour);

  const dayGapjaIndex = getGapjaIndex(
    result.pillars.day.stem.index,
    result.pillars.day.branch.index
  );
  const safeDayGapja = dayGapjaIndex >= 0 ? dayGapjaIndex : 0;

  const gongmang = analyzeGongmang(result, safeDayGapja);
  const johu = analyzeJohu(result);
  const structuralSynthesis = synthesizeStructureAndShensha(result);

  const iljuName = `${result.pillars.day.stem.hangul}${result.pillars.day.branch.hangul}`;
  const suppMeta = ELEMENT_META[johu.supplementElement];
  const yongMeta = ELEMENT_META[result.yongshin.primary];
  const gongmangSummaryShort =
    gongmang.affectedPillars.length > 0
      ? `${gongmang.affectedDetails.map((d) => d.pillarLabel).join('·')} 공망의 창의적 여백`
      : '공망의 빈틈없이 채워진 실행 밀도';

  const executiveSummary =
    `${iljuName} 일주는 납음상 '${dayNayeum.nameKo}(${dayNayeum.hanja})'—${dayNayeum.metaphor}의 기질을 지니며, ` +
    `${result.gyeokguk.name}과 주력 십성 '${structuralSynthesis.dominantTenGodGroup}' 에너지가 맞물려 ${result.strength.level}(${result.strength.score}점)의 흐름을 이룹니다. ` +
    `${johu.seasonLabel} 환경에서는 ${suppMeta.labelKo}(${suppMeta.labelHanja})의 조후 보완과 ${yongMeta.labelKo}(${yongMeta.labelHanja}) 용신의 조화가 핵심이며, ` +
    `${gongmangSummaryShort}을 살려 주체적인 삶의 리듬을 설계할 때 가장 깊은 성취로 이어집니다.`;

  return {
    pillarNayeum: {
      year: yearNayeum,
      month: monthNayeum,
      day: dayNayeum,
      hour: hourNayeum,
    },
    gongmang,
    johu,
    structuralSynthesis,
    executiveSummary,
  };
}
