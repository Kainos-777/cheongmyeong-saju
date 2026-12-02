import type { BirthInput, ElementKey } from '../types/saju';
import { BRANCHES, ELEMENT_META, SIXTY_GAPJA, STEMS } from './constants';
import {
  getLunarMonthDays,
  getLunarTableEntries,
  lunarToSolar,
  solarToLunar,
} from './lunarTable';
import { gregorianToJdn } from './solarTerms';

export type TojeongGrade = '대길' | '길' | '평길' | '주의';

export interface TojeongDomainFortune {
  label: string;
  score: number;
  advice: string;
}

export interface TojeongMonthFortune {
  month: number;
  score: number;
  grade: TojeongGrade;
  keyword: string;
  poemLine: string;
  advice: string;
}

export interface TojeongLuckyPrescription {
  direction: string;
  color: string;
  colorHex: string;
  element: string;
  elementKey: ElementKey;
  actionHint: string;
  cautionHint: string;
}

export interface TojeongFormulaBreakdown {
  targetYear: number;
  koreanAge: number;
  birthSolarStr: string;
  lunarBirthStr: string;
  lunarMonth: number;
  clampedLunarDay: number;
  targetMonthDays: number;
  taeseNumber: number;
  wolgeonNumber: number;
  iljinNumber: number;
  taeseGapja: string;
  wolgeonGapja: string;
  iljinGapja: string;
  upperFormula: string;
  middleFormula: string;
  lowerFormula: string;
}

export interface TojeongResult {
  gwaeCode: string;
  upper: number;
  middle: number;
  lower: number;
  gwaeNameKo: string;
  gwaeNameHanja: string;
  upperInfo: {
    index: number;
    nameKo: string;
    hanja: string;
    trigramSymbol: string;
    nature: string;
    element: ElementKey;
    coreMeaning: string;
  };
  middleInfo: {
    index: number;
    nameKo: string;
    hanja: string;
    phase: string;
    coreMeaning: string;
  };
  lowerInfo: {
    index: number;
    nameKo: string;
    hanja: string;
    arc: string;
    coreMeaning: string;
  };
  poeticVerses: [string, string, string, string];
  plainSummary: string;
  grade: TojeongGrade;
  overallScore: number;
  domains: TojeongDomainFortune[];
  luckyPrescription: TojeongLuckyPrescription;
  formulaBreakdown: TojeongFormulaBreakdown;
  months: TojeongMonthFortune[];
}

/**
 * Classical Tojeong Bigyeol Stem Numbers (천간수):
 * 갑기9(0,5), 을경8(1,6), 병신7(2,7), 정임6(3,8), 무계5(4,9)
 */
export const TOJEONG_STEM_NUM: readonly number[] = [9, 8, 7, 6, 5, 9, 8, 7, 6, 5];

/**
 * Classical Tojeong Bigyeol Branch Numbers (지지수):
 * 자오9(0,6), 축미8(1,7), 인신7(2,8), 묘유6(3,9), 진술5(4,10), 사해4(5,11)
 */
export const TOJEONG_BRANCH_NUM: readonly number[] = [
  9, 8, 7, 6, 5, 4, 9, 8, 7, 6, 5, 4,
];

interface UpperMeta {
  index: number;
  nameKo: string;
  hanja: string;
  trigramSymbol: string;
  nature: string;
  element: ElementKey;
  benefitElement: ElementKey;
  coreMeaning: string;
  baseScore: number;
  natureTag: string;
  domainBias: [number, number, number, number, number];
}

const UPPER_META: Record<number, UpperMeta> = {
  1: {
    index: 1,
    nameKo: '건괘',
    hanja: '乾',
    trigramSymbol: '☰',
    nature: '하늘',
    element: 'metal',
    benefitElement: 'water',
    coreMeaning: '하늘의 크고 맑은 양기 — 품은 뜻을 세우고 큰 판을 여는 기상',
    baseScore: 80,
    natureTag: '하늘의 기상',
    domainBias: [4, 9, 1, 3, 6],
  },
  2: {
    index: 2,
    nameKo: '태괘',
    hanja: '兌',
    trigramSymbol: '☱',
    nature: '못',
    element: 'metal',
    benefitElement: 'earth',
    coreMeaning: '맑은 연못의 기쁨 — 사람과 재물이 어울려 웃음이 모이는 기운',
    baseScore: 76,
    natureTag: '연못의 윤택함',
    domainBias: [6, 3, 9, 2, 5],
  },
  3: {
    index: 3,
    nameKo: '리괘',
    hanja: '離',
    trigramSymbol: '☲',
    nature: '불',
    element: 'fire',
    benefitElement: 'wood',
    coreMeaning: '밝게 타오르는 불빛 — 실력이 세상에 드러나고 이름이 높아지는 기운',
    baseScore: 78,
    natureTag: '태양의 광명',
    domainBias: [3, 8, 5, -2, 7],
  },
  4: {
    index: 4,
    nameKo: '진괘',
    hanja: '震',
    trigramSymbol: '☳',
    nature: '우뢰',
    element: 'wood',
    benefitElement: 'fire',
    coreMeaning: '봄을 깨우는 우뢰 — 정체된 흐름을 흔들어 새 출발을 일으키는 기운',
    baseScore: 71,
    natureTag: '우뢰의 약동',
    domainBias: [2, 7, 1, -3, 4],
  },
  5: {
    index: 5,
    nameKo: '손괘',
    hanja: '巽',
    trigramSymbol: '☴',
    nature: '바람',
    element: 'wood',
    benefitElement: 'water',
    coreMeaning: '두루 스며드는 순풍 — 부드러운 소통과 문서·계약이 순조로운 기운',
    baseScore: 74,
    natureTag: '순풍의 흐름',
    domainBias: [5, 4, 8, 3, 6],
  },
  6: {
    index: 6,
    nameKo: '감괘',
    hanja: '坎',
    trigramSymbol: '☵',
    nature: '물',
    element: 'water',
    benefitElement: 'metal',
    coreMeaning: '깊고 지혜로운 물 — 험한 고비에서도 유연하게 길을 뚫고 나아가는 기운',
    baseScore: 63,
    natureTag: '깊은 물결의 지혜',
    domainBias: [1, 2, 3, -5, 5],
  },
  7: {
    index: 7,
    nameKo: '간괘',
    hanja: '艮',
    trigramSymbol: '☶',
    nature: '산',
    element: 'earth',
    benefitElement: 'fire',
    coreMeaning: '묵직하게 솟은 산 — 함부로 흔들리지 않고 자산을 지켜 축적하는 기운',
    baseScore: 69,
    natureTag: '큰 산의 무게',
    domainBias: [7, 3, -1, 5, 2],
  },
  8: {
    index: 8,
    nameKo: '곤괘',
    hanja: '坤',
    trigramSymbol: '☷',
    nature: '땅',
    element: 'earth',
    benefitElement: 'wood',
    coreMeaning: '만물을 품는 대지 — 묵묵한 성실함이 두터운 복과 신뢰로 돌아오는 기운',
    baseScore: 73,
    natureTag: '대지의 포용',
    domainBias: [6, 4, 7, 6, 4],
  },
};

interface MiddleMeta {
  index: number;
  nameKo: string;
  hanja: string;
  phase: string;
  coreMeaning: string;
  scoreDelta: number;
  peakMonthOffset: number;
  cycleSummary: string;
}

const MIDDLE_META: Record<number, MiddleMeta> = {
  1: {
    index: 1,
    nameKo: '초입',
    hanja: '初入',
    phase: '새 기운이 열리는 시작의 마디',
    coreMeaning: '서두르지 않고 씨앗을 고르게 심으면 해가 갈수록 크게 자라는 자리',
    scoreDelta: -3,
    peakMonthOffset: 1,
    cycleSummary: '올해는 묵은 틀을 걷고 새로운 궤도에 첫 발을 들이는 초입의 시기',
  },
  2: {
    index: 2,
    nameKo: '성장',
    hanja: '成長',
    phase: '기세가 뻗고 인연이 닿는 확장기',
    coreMeaning: '준비해 온 역량이 눈에 띄기 시작하고 협력의 손길이 모이는 자리',
    scoreDelta: 6,
    peakMonthOffset: 3,
    cycleSummary: '작은 싹이 가지를 뻗듯 활동 반경과 인맥이 활짝 열리는 성장의 시기',
  },
  3: {
    index: 3,
    nameKo: '전환',
    hanja: '轉換',
    phase: '물길이 바뀌는 분기점과 조율기',
    coreMeaning: '익숙한 방식을 점검하고 새 방향을 가려 잡아야 더 큰 화를 피하는 자리',
    scoreDelta: -9,
    peakMonthOffset: 6,
    cycleSummary: '낡은 습관과 새 기회 사이에서 현명한 선택이 요구되는 전환의 시기',
  },
  4: {
    index: 4,
    nameKo: '결실',
    hanja: '結實',
    phase: '공력이 열매로 드러나는 수확기',
    coreMeaning: '그동안 뿌려둔 노력의 대가가 재물·직위·평판으로 되돌아오는 자리',
    scoreDelta: 10,
    peakMonthOffset: 8,
    cycleSummary: '묵묵히 다져 온 실력이 눈에 보이는 성과와 보상으로 맺어지는 결실의 시기',
  },
  5: {
    index: 5,
    nameKo: '안정',
    hanja: '安定',
    phase: '기반이 굳건히 다져지는 순항기',
    coreMeaning: '큰 풍파 없이 평온을 유지하며 가업과 일상의 격을 높이는 자리',
    scoreDelta: 5,
    peakMonthOffset: 9,
    cycleSummary: '흔들리던 마음이 제자리를 찾고 안팎의 균형이 단단히 잡히는 안정의 시기',
  },
  6: {
    index: 6,
    nameKo: '정리',
    hanja: '整理',
    phase: '넘침을 덜고 다음을 비축하는 수렴기',
    coreMeaning: '무리한 확장을 멈추고 흩어진 일을 갈무리할수록 내실이 깊어지는 자리',
    scoreDelta: -11,
    peakMonthOffset: 10,
    cycleSummary: '겉으로 뻗기보다 안을 살피고 불필요한 가지를 쳐내야 빛나는 정리의 시기',
  },
};

interface LowerMeta {
  index: number;
  nameKo: string;
  hanja: string;
  arc: string;
  coreMeaning: string;
  scoreDelta: number;
  postureLine: string;
}

const LOWER_META: Record<number, LowerMeta> = {
  1: {
    index: 1,
    nameKo: '상승',
    hanja: '上昇',
    arc: '위로 뻗어 오르는 진취의 결',
    coreMeaning: '때가 무르익었으니 주저하지 말고 한 계단 위로 나아가야 운이 트입니다.',
    scoreDelta: 8,
    postureLine: '발걸음이 가볍고 뜻이 높아지니 과감히 한 걸음 내딛기 좋습니다.',
  },
  2: {
    index: 2,
    nameKo: '조화',
    hanja: '調和',
    arc: '사람과 일이 어우러지는 화평의 결',
    coreMeaning: '혼자 앞서기보다 곁의 사람과 호흡을 맞출 때 두 배의 복이 들어옵니다.',
    scoreDelta: 3,
    postureLine: '너그러운 말 한마디와 협업의 태도가 귀한 인연을 불러 모읍니다.',
  },
  3: {
    index: 3,
    nameKo: '성찰',
    hanja: '省察',
    arc: '안으로 깊이를 더하는 지혜의 결',
    coreMeaning: '속도를 한 박자 늦추고 실속을 점검할수록 숨은 복록이 온전히 지켜집니다.',
    scoreDelta: -7,
    postureLine: '조급함을 내려놓고 내실을 다지면 뜻밖의 실수를 막고 평안을 얻습니다.',
  },
};

interface SceneEntry {
  ko: string;
  hanja: string;
  verse1: string;
  motif: string;
}

/**
 * 8 Upper × 6 Middle = 48 strictly distinct 2-char Korean/Hanja classical scenes.
 */
const SCENE_MATRIX: Record<number, Record<number, SceneEntry>> = {
  1: {
    1: { ko: '창공', hanja: '蒼空', verse1: '구름 걷힌 푸른 하늘 동녘부터 트여 오니', motif: '막힘없이 열린 새벽 하늘' },
    2: { ko: '비룡', hanja: '飛龍', verse1: '연못에 깃들던 용이 맑은 구름을 얻었으니', motif: '기세를 타고 오르는 큰 용' },
    3: { ko: '천문', hanja: '天門', verse1: '굳게 닫혔던 하늘 문이 바람 따라 열리는데', motif: '새 국면이 열리는 천문' },
    4: { ko: '일월', hanja: '日月', verse1: '밝은 해와 둥근 달이 천하를 나란히 비추니', motif: '온 세상을 비추는 일월' },
    5: { ko: '은하', hanja: '銀河', verse1: '밤하늘 은하수 고요히 흘러 만상을 감싸니', motif: '잔잔히 빛나는 밤 은하' },
    6: { ko: '건곤', hanja: '乾坤', verse1: '하늘이 거두고 땅이 품으니 때를 다시 기다릴제', motif: '초심을 가다듬는 건곤' },
  },
  2: {
    1: { ko: '옥지', hanja: '玉池', verse1: '옥빛 연못 가장자리에 맑은 샘이 솟아나니', motif: '맑은 물이 차오르는 옥지' },
    2: { ko: '춘담', hanja: '春潭', verse1: '봄빛 머금은 못 물이 넉넉히 불어나는데', motif: '온기가 감도는 깊은 봄 못' },
    3: { ko: '금린', hanja: '金鱗', verse1: '물결 일렁이는 못에서 금빛 비늘이 번뜩이니', motif: '변화를 감지한 연못의 고기' },
    4: { ko: '연화', hanja: '蓮華', verse1: '맑은 연못 한가운데 연꽃 봉오리 활짝 피니', motif: '청초하게 피어난 연꽃' },
    5: { ko: '서호', hanja: '西湖', verse1: '저녁 노을 물든 서쪽 호수에 물결이 잔잔하니', motif: '평온한 저녁빛의 호수' },
    6: { ko: '취수', hanja: '翠水', verse1: '비취빛 맑은 물이 바위 틈에 고여 맑아지니', motif: '불순물을 가라앉힌 맑은 물' },
  },
  3: {
    1: { ko: '조양', hanja: '朝陽', verse1: '새벽 바다 너머로 첫 아침 해가 붉게 솟으니', motif: '동해 위로 떠오른 아침 해' },
    2: { ko: '단봉', hanja: '丹鳳', verse1: '오동나무 가지 위에 붉은 봉황이 날개를 펴니', motif: '고귀한 날갯짓을 켠 봉황' },
    3: { ko: '명촉', hanja: '明燭', verse1: '바람 불어도 꺼지지 않는 맑은 촛불을 세우니', motif: '흔들림 없이 밝힌 촛불' },
    4: { ko: '화운', hanja: '火雲', verse1: '구름 사이로 찬란한 햇살이 사방에 퍼지니', motif: '하늘을 수놓은 빛의 구름' },
    5: { ko: '성화', hanja: '星火', verse1: '작은 등불들이 모여 별빛처럼 길목을 비추니', motif: '여럿이 모여 밝힌 별빛 등불' },
    6: { ko: '청등', hanja: '靑燈', verse1: '고요한 서재에 푸른 등불만 은은히 남았으니', motif: '깊은 사색을 비추는 청등' },
  },
  4: {
    1: { ko: '춘뢰', hanja: '春雷', verse1: '겨우내 닫혔던 땅을 첫 봄 우뢰가 울려 깨우니', motif: '만물을 깨우는 첫 봄 우뢰' },
    2: { ko: '청목', hanja: '靑木', verse1: '물오른 푸른 나무마다 새 가지가 힘차게 뻗으니', motif: '왕성히 뻗는 푸른 나무' },
    3: { ko: '경칩', hanja: '驚蟄', verse1: '우뢰 소리 한 번에 묵은 허물을 벗고 일어서니', motif: '잠을 깨고 나온 새 기운' },
    4: { ko: '동림', hanja: '東林', verse1: '동쪽 숲에 새벽 햇살과 바람이 함께 깃드니', motif: '생기 가득한 동쪽 숲' },
    5: { ko: '진흥', hanja: '振興', verse1: '오랜 땀방울이 마침내 우렁찬 울림으로 퍼지니', motif: '다시 일어서는 우렁찬 기세' },
    6: { ko: '고송', hanja: '古松', verse1: '비바람 견딘 노송이 깊은 뿌리를 다시 굳히니', motif: '변함없이 서 있는 늙은 소나무' },
  },
  5: {
    1: { ko: '청풍', hanja: '淸風', verse1: '답답하던 가슴에 맑은 바람이 불어와 씻어주니', motif: '시원히 불어오는 맑은 바람' },
    2: { ko: '춘풍', hanja: '春風', verse1: '따스한 봄바람이 얼어붙은 계곡을 녹여주니', motif: '만물을 깨우는 온화한 봄바람' },
    3: { ko: '만범', hanja: '滿帆', verse1: '방향을 가늠해 돛을 올리니 순풍이 가득 차는데', motif: '바람을 가득 안은 돛배' },
    4: { ko: '계향', hanja: '桂香', verse1: '가을 바람결을 타고 계수나무 향기가 멀리 퍼지니', motif: '멀리까지 번지는 귀한 향기' },
    5: { ko: '죽림', hanja: '竹林', verse1: '푸른 대나무 숲 사이로 맑은 바람 소리 고우니', motif: '대나무 숲을 스치는 청풍' },
    6: { ko: '미풍', hanja: '微風', verse1: '소란을 잠재우는 잔잔한 바람이 풀잎을 쓰다듬으니', motif: '마음을 식혀주는 맑은 미풍' },
  },
  6: {
    1: { ko: '원천', hanja: '源泉', verse1: '깊은 바위 틈에서 마르지 않을 샘이 솟아나니', motif: '마르지 않는 첫 물줄기' },
    2: { ko: '계류', hanja: '溪流', verse1: '작은 시냇물이 골짜기를 돌아 넉넉히 불어나니', motif: '굽이치며 커지는 시냇물' },
    3: { ko: '창해', hanja: '滄海', verse1: '거친 파도를 마주하고도 물러서지 않을 마음을 잡으니', motif: '큰 바다를 건너는 결단' },
    4: { ko: '감로', hanja: '甘露', verse1: '오랜 가뭄 끝에 잎사귀마다 단 이슬이 맺히니', motif: '갈증을 씻어주는 단 이슬' },
    5: { ko: '유수', hanja: '流水', verse1: '흐르는 물이 웅덩이를 채운 뒤에야 바다로 가듯', motif: '순리대로 흐르는 깊은 물' },
    6: { ko: '심연', hanja: '深淵', verse1: '겉은 잔잔하나 깊은 못 아래 큰 힘이 갈무리되니', motif: '고요 속에 힘을 품은 심연' },
  },
  7: {
    1: { ko: '태산', hanja: '泰山', verse1: '큰 산 기슭에 첫 디딤돌을 단단히 놓았으니', motif: '흔들리지 않는 산의 초석' },
    2: { ko: '청산', hanja: '靑山', verse1: '푸른 산허리에 소나무와 맑은 안개가 어우러지니', motif: '푸른 기운이 서린 산자락' },
    3: { ko: '심산', hanja: '深山', verse1: '깊은 산길에서 잠시 멈춰 나침반을 고쳐 잡으니', motif: '깊은 산중의 고요한 갈림길' },
    4: { ko: '고봉', hanja: '高峰', verse1: '높은 봉우리에 올라 굽어보니 온 들판이 한눈인데', motif: '정상에서 바라보는 넓은 세상' },
    5: { ko: '운암', hanja: '雲巖', verse1: '흰 구름이 바위를 감싸 안아 풍치가 더없이 넉넉하니', motif: '구름을 두른 반석의 자리' },
    6: { ko: '석실', hanja: '石室', verse1: '단단한 바위 집에서 겨울을 나며 씨앗을 지키니', motif: '다음 계절을 예비하는 석실' },
  },
  8: {
    1: { ko: '옥야', hanja: '沃野', verse1: '기름진 들판에 새 이랑을 내어 씨를 고르게 뿌리니', motif: '비옥한 들녘의 첫 봄갈이' },
    2: { ko: '대지', hanja: '大地', verse1: '따뜻해진 대지 위로 새싹이 다투어 고개를 드니', motif: '생명을 밀어 올리는 큰 땅' },
    3: { ko: '후토', hanja: '厚土', verse1: '바람이 불어도 두터운 흙이 뿌리를 굳건히 잡으니', motif: '중심을 지켜주는 두터운 땅' },
    4: { ko: '추야', hanja: '秋野', verse1: '가을 들판마다 누런 이삭이 고개를 숙여 넉넉하니', motif: '황금빛으로 물든 풍요의 들' },
    5: { ko: '평원', hanja: '平原', verse1: '막힘없는 넓은 들 위로 길이 반듯하게 뻗어 있으니', motif: '순탄하게 펼쳐진 평원의 길' },
    6: { ko: '고목', hanja: '枯木', verse1: '묵은 고목 밑동에서 조용히 새 순이 머리를 내미니', motif: '긴 겨울 끝에 돋는 새 희망' },
  },
};

interface ActionEntry {
  ko: string;
  hanja: string;
  verse2: string;
  actionTag: string;
}

/**
 * 8 Upper × 3 Lower = 24 action pairs (combined with 48 scenes -> 144 strictly unique Gwae names).
 */
const ACTION_MATRIX: Record<number, Record<number, ActionEntry>> = {
  1: {
    1: { ko: '승천', hanja: '昇天', verse2: '날개를 펴고 높이 오르니 사방에 거칠 것이 없으며', actionTag: '거침없는 비상' },
    2: { ko: '화기', hanja: '和氣', verse2: '윗사람과 아랫사람 뜻이 맞으니 맑은 기운이 감돌고', actionTag: '인화의 덕' },
    3: { ko: '관성', hanja: '觀星', verse2: '별빛을 헤아리며 나아갈 때와 멈출 때를 가려 살피니', actionTag: '신중한 관망' },
  },
  2: {
    1: { ko: '약어', hanja: '躍魚', verse2: '물고기가 물결을 박차고 힘차게 뛰어오르듯 활기가 넘치며', actionTag: '생동하는 도약' },
    2: { ko: '춘수', hanja: '春水', verse2: '봄물처럼 따뜻한 말씨에 좋은 인연이 절로 모여들고', actionTag: '따스한 교감' },
    3: { ko: '지수', hanja: '止水', verse2: '맑은 거울처럼 마음을 비우고 실속부터 먼저 헤아리니', actionTag: '청명한 분별' },
  },
  3: {
    1: { ko: '출해', hanja: '出海', verse2: '어둠을 뚫고 눈부신 빛을 드러내니 만인이 우러르며', actionTag: '찬란한 발현' },
    2: { ko: '보광', hanja: '寶光', verse2: '서로 다른 재주가 어우러져 귀한 빛을 발하고', actionTag: '상생의 광채' },
    3: { ko: '심명', hanja: '心明', verse2: '겉치레보다 마음의 등불을 밝히니 시비가 절로 맑아지니', actionTag: '밝은 통찰' },
  },
  4: {
    1: { ko: '발아', hanja: '發芽', verse2: '막혔던 땅을 뚫고 새 기운이 힘껏 솟구쳐 오르며', actionTag: '새로운 도약' },
    2: { ko: '생동', hanja: '生動', verse2: '주변과 손발이 맞아 활기찬 변화가 이어지고', actionTag: '함께 여는 활기' },
    3: { ko: '자성', hanja: '自省', verse2: '큰 소리보다 안으로 다짐을 세워 경솔함을 경계하니', actionTag: '단단한 자중' },
  },
  5: {
    1: { ko: '득세', hanja: '得勢', verse2: '순풍을 만난 배처럼 추진하던 일이 속도를 얻으며', actionTag: '순풍의 추진력' },
    2: { ko: '상화', hanja: '祥和', verse2: '원망을 풀고 화목을 세우니 문서와 계약이 순조롭고', actionTag: '화합의 순리' },
    3: { ko: '청음', hanja: '淸音', verse2: '조용히 귀를 기울여 참된 조언과 허언을 가려내니', actionTag: '맑은 분별력' },
  },
  6: {
    1: { ko: '승주', hanja: '乘舟', verse2: '노를 저어 물살을 타니 먼 곳의 재물과 소식이 닿으며', actionTag: '과감한 도강' },
    2: { ko: '윤택', hanja: '潤澤', verse2: '메마른 땅을 적시듯 베푼 정성이 배로 돌아오고', actionTag: '유연한 상생' },
    3: { ko: '청류', hanja: '淸流', verse2: '깊이를 먼저 재고 돌다리를 두드린 뒤에 건너가니', actionTag: '지혜로운 우회' },
  },
  7: {
    1: { ko: '등정', hanja: '登頂', verse2: '한 걸음씩 밟아 마침내 높은 마루에 깃발을 세우며', actionTag: '꾸준한 성취' },
    2: { ko: '득옥', hanja: '得玉', verse2: '오랜 믿음으로 맺은 벗에게서 귀한 보배를 얻고', actionTag: '신의의 보답' },
    3: { ko: '수성', hanja: '守成', verse2: '새로 벌이기보다 이미 얻은 터전을 굳건히 지키니', actionTag: '견고한 수성' },
  },
  8: {
    1: { ko: '춘경', hanja: '春耕', verse2: '부지런히 일군 보람이 큰 수확의 기쁨으로 이어지며', actionTag: '성실한 결실' },
    2: { ko: '재물', hanja: '載物', verse2: '넉넉한 품으로 사람을 품으니 복록이 집안에 쌓이고', actionTag: '포용의 복록' },
    3: { ko: '봉춘', hanja: '逢春', verse2: '묵묵히 자리를 지키며 인내하니 마침내 새 봄을 맞으니', actionTag: '인내 끝의 개화' },
  },
};

const MIDDLE_LOWER_VERSES: Record<number, Record<number, { verse3: string; verse4: string }>> = {
  1: {
    1: {
      verse3: '첫걸음에 동서로 길한 징조가 잇따라 비치니',
      verse4: '망설임을 거두고 초심대로 밀고 나가면 큰 바탕을 세우리라.',
    },
    2: {
      verse3: '초입의 들판에서 뜻맞는 동반자를 만나 손을 잡으니',
      verse4: '서로 공을 나누며 나아가면 작은 씨앗이 숲을 이루리라.',
    },
    3: {
      verse3: '시작의 문턱에서 앞뒤 사정을 찬찬히 헤아려 살피니',
      verse4: '첫 단추를 바르게 끼운 덕에 하반기 큰 근심이 없으리라.',
    },
  },
  2: {
    1: {
      verse3: '기세가 한창 오르니 명예와 재물이 함께 문을 두드리고',
      verse4: '겸손을 잃지 않고 정진하면 바라는 소망을 능히 이루리라.',
    },
    2: {
      verse3: '안팎의 인연이 두터워져 막혔던 길이 절로 열리니',
      verse4: '귀인의 천거를 기꺼이 받아들이면 집안에 웃음꽃이 피리라.',
    },
    3: {
      verse3: '기운이 자랄수록 스스로 교만과 과욕을 경계하니',
      verse4: '분수를 지키며 한 걸음씩 쌓아가면 오래도록 빛이 나리라.',
    },
  },
  3: {
    1: {
      verse3: '변화의 갈림길에서 과감히 낡은 틀을 깨고 나아가니',
      verse4: '위기를 기회로 바꾸는 결단 끝에 뜻밖의 활로가 열리리라.',
    },
    2: {
      verse3: '갈라진 길 위에서도 사람 사이의 신의를 먼저 지키니',
      verse4: '다툼을 피하고 양보로써 얻으니 결국 실속이 내 편이 되리라.',
    },
    3: {
      verse3: '풍랑이 스치는 자리라 섣부른 투자와 이동을 삼가니',
      verse4: '한 발 물러서서 때를 기다리면 비바람 뒤 맑은 하늘을 보리라.',
    },
  },
  4: {
    1: {
      verse3: '오랜 노고가 비로소 황금빛 열매로 세상에 드러나니',
      verse4: '큰 복이 문 앞에 섰으니 기쁨을 나누면 그 빛이 더욱 길리라.',
    },
    2: {
      verse3: '쌓아 올린 덕망으로 인해 귀인과 동료가 함께 축하하니',
      verse4: '공을 주변에 돌리고 감사할 줄 알면 복록이 대를 이어 가리라.',
    },
    3: {
      verse3: '거둔 성과가 적지 않으나 새는 구멍을 먼저 막아 두니',
      verse4: '수확한 곡식을 튼튼한 곳간에 들이면 겨울에도 걱정 없으리라.',
    },
  },
  5: {
    1: {
      verse3: '탄탄해진 기반 위에서 한 단계 더 높은 도약을 꾀하니',
      verse4: '마음이 곧고 행동이 바르니 윗자리의 신임이 날로 깊어지리라.',
    },
    2: {
      verse3: '가정이 화목하고 일터가 평온하니 만사에 순리가 흐르고',
      verse4: '지금의 궤도를 꾸준히 이어가면 재물과 건강이 함께 따르리라.',
    },
    3: {
      verse3: '평안한 날일수록 다음 계절의 바람을 미리 살피니',
      verse4: '작은 약속도 가벼이 여기지 않으면 오래도록 평안을 누리리라.',
    },
  },
  6: {
    1: {
      verse3: '묵은 짐을 훌훌 털어내고 새 판을 짤 용기가 솟으니',
      verse4: '불필요한 인연과 일을 과감히 비우면 새로운 복이 들어오리라.',
    },
    2: {
      verse3: '마무리의 자리에서 사람들과 따뜻이 정을 나누고 정리하니',
      verse4: '끝맺음이 단정하여 떠난 자리마다 아름다운 이름이 남으리라.',
    },
    3: {
      verse3: '해가 저무는 자리라 무리하게 움직이지 않고 심신을 추스르니',
      verse4: '묵묵히 내실을 다지며 다가올 새봄을 맞으면 큰 화가 물러가리라.',
    },
  },
};

const LUNAR_MONTH_FLAVORS: readonly {
  branchIdx: number;
  element: ElementKey;
  seasonKo: string;
  imagery: string;
}[] = [
  { branchIdx: 2, element: 'wood', seasonKo: '정월(초봄)', imagery: '얼었던 땅이 풀리고 첫 숨이 트이는' },
  { branchIdx: 3, element: 'wood', seasonKo: '2월(중춘)', imagery: '꽃망울이 터지듯 소식이 잦아지는' },
  { branchIdx: 4, element: 'earth', seasonKo: '3월(늦봄)', imagery: '흐름을 다져 중심을 세워야 하는' },
  { branchIdx: 5, element: 'fire', seasonKo: '4월(초여름)', imagery: '활기가 커지며 바깥 활동이 늘어나는' },
  { branchIdx: 6, element: 'fire', seasonKo: '5월(한여름)', imagery: '볕이 뜨거워 열정과 조율이 교차하는' },
  { branchIdx: 7, element: 'earth', seasonKo: '6월(늦여름)', imagery: '숨 고르기로 내실을 지켜야 빛나는' },
  { branchIdx: 8, element: 'metal', seasonKo: '7월(초가을)', imagery: '선선한 바람 속에 결단이 또렷해지는' },
  { branchIdx: 9, element: 'metal', seasonKo: '8월(한가위)', imagery: '들녘의 결실처럼 보람이 드러나는' },
  { branchIdx: 10, element: 'earth', seasonKo: '9월(늦가을)', imagery: '거둔 것을 정리해 곳간을 채우는' },
  { branchIdx: 11, element: 'water', seasonKo: '10월(초겨울)', imagery: '깊은 지혜로 앞날을 설계하기 좋은' },
  { branchIdx: 0, element: 'water', seasonKo: '동짓달(한겨울)', imagery: '고요함 속에서 새 기운이 잉태되는' },
  { branchIdx: 1, element: 'earth', seasonKo: '섣달(해넘이)', imagery: '한 해를 단정히 갈무리하고 새해를 여는' },
];

function clampScore(value: number, min = 45, max = 98): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function gradeFromScore(score: number): TojeongGrade {
  if (score >= 85) return '대길';
  if (score >= 72) return '길';
  if (score >= 58) return '평길';
  return '주의';
}

function getElementHarmonyDelta(a: ElementKey, b: ElementKey): number {
  if (a === b) return 4;
  const generates: Record<ElementKey, ElementKey> = {
    wood: 'fire',
    fire: 'earth',
    earth: 'metal',
    metal: 'water',
    water: 'wood',
  };
  if (generates[a] === b || generates[b] === a) return 6;
  const controls: Record<ElementKey, ElementKey> = {
    wood: 'earth',
    earth: 'water',
    water: 'fire',
    fire: 'metal',
    metal: 'wood',
  };
  if (controls[a] === b || controls[b] === a) return -5;
  return 1;
}

/**
 * Compute all interpretive data for any canonical (upper 1..8, middle 1..6, lower 1..3) triad.
 * Exposed for deterministic verification of all 144 Tojeong Gwae codes ("111".."863").
 */
export function buildTojeongGwaeContent(
  upper: number,
  middle: number,
  lower: number
): Omit<TojeongResult, 'formulaBreakdown'> {
  const u = Math.max(1, Math.min(8, Math.trunc(upper)));
  const m = Math.max(1, Math.min(6, Math.trunc(middle)));
  const l = Math.max(1, Math.min(3, Math.trunc(lower)));

  const upperMeta = UPPER_META[u];
  const middleMeta = MIDDLE_META[m];
  const lowerMeta = LOWER_META[l];
  const scene = SCENE_MATRIX[u][m];
  const action = ACTION_MATRIX[u][l];
  const mlVerse = MIDDLE_LOWER_VERSES[m][l];

  const gwaeCode = `${u}${m}${l}`;
  const gwaeNameKo = `${scene.ko}${action.ko}`;
  const gwaeNameHanja = `${scene.hanja}${action.hanja}`;

  const rawOverall =
    upperMeta.baseScore + middleMeta.scoreDelta + lowerMeta.scoreDelta;
  const overallScore = clampScore(rawOverall, 45, 98);
  const grade = gradeFromScore(overallScore);

  const poeticVerses: [string, string, string, string] = [
    `${scene.verse1} (${scene.hanja})`,
    `${action.verse2} (${action.hanja})`,
    `${upperMeta.natureTag} 아래 ${mlVerse.verse3}`,
    mlVerse.verse4,
  ];

  const plainSummary =
    `${gwaeNameKo}(${gwaeNameHanja}) 괘는 ${upperMeta.nature}(${upperMeta.hanja})의 기상 위에 ` +
    `${middleMeta.cycleSummary}가 겹치고, ${lowerMeta.postureLine} ` +
    `한 해를 통틀어 '${scene.motif}'이 '${action.actionTag}'으로 이어지는 흐름이니, ` +
    (grade === '대길'
      ? '큰 물결을 믿고 소신껏 움직이면 명예와 실속을 함께 거두는 좋은 운입니다.'
      : grade === '길'
        ? '순리에 맞춰 차분히 속도를 내면 주변의 도움 속에 알찬 결실을 맺는 운입니다.'
        : grade === '평길'
          ? '무리한 욕심만 덜어내면 평탄함 속에서 꼭 필요한 실속을 지킬 수 있는 운입니다.'
          : '겉으로 서두르기보다 기본기를 다지고 계약·건강·말수를 점검해야 오히려 복을 지키는 운입니다.');

  const domainDefs: {
    label: string;
    bias: number;
    buildAdvice: () => string;
  }[] = [
    {
      label: '재물운',
      bias: upperMeta.domainBias[0] + (m === 4 ? 7 : m === 3 ? -4 : m === 6 ? -5 : 2),
      buildAdvice: () =>
        m === 4 || u === 7 || u === 8
          ? `${scene.motif}의 기운 덕분에 묵묵히 쌓은 노력이 실질적인 수입과 자산으로 이어집니다. 다만 충동적인 지출만 줄이면 곳간이 넉넉합니다.`
          : l === 3 || m === 3
            ? '큰 한 방이나 무리한 투자보다는 현금 흐름을 지키는 것이 최선입니다. 보증·공동 투자 문서는 한 번 더 확인하세요.'
            : '작은 수입이 꾸준히 모여 큰 덩어리가 되는 흐름입니다. 단기 유행보다 본업의 가치를 높이는 쪽이 유리합니다.',
    },
    {
      label: '성취·직업운',
      bias: upperMeta.domainBias[1] + (l === 1 ? 6 : l === 3 ? -3 : 2),
      buildAdvice: () =>
        u === 1 || u === 3 || l === 1
          ? `${action.actionTag}의 기세가 강해 기획·승진·자격 취득에서 두각을 나타내기 좋습니다. 주저하던 제안이 있다면 먼저 꺼내 보세요.`
          : '기존 역할을 탄탄히 다지면서 전문성을 깊게 파고들 때 신뢰가 쌓입니다. 속도보다 완성도가 승부를 가릅니다.',
    },
    {
      label: '대인·애정운',
      bias: upperMeta.domainBias[2] + (l === 2 ? 7 : l === 3 ? -2 : 1),
      buildAdvice: () =>
        l === 2 || u === 2 || u === 5
          ? '말과 태도에 온기가 실려 오해가 풀리고 든든한 동료나 반가운 인연을 만나기 쉽습니다. 먼저 안부를 건네 보세요.'
          : '가까운 사이일수록 예의를 지키고 감정적인 즉답을 한 템포 미루면 불필요한 마찰 없이 깊은 신뢰를 지킬 수 있습니다.',
    },
    {
      label: '건강운',
      bias: upperMeta.domainBias[3] + (m === 6 ? -3 : m === 5 ? 4 : 0),
      buildAdvice: () =>
        u === 6 || u === 4 || m === 6
          ? `일교차와 수면 리듬 관리가 핵심입니다. ${ELEMENT_META[upperMeta.element].organKo} 계통의 피로가 쌓이지 않도록 주 2회 가벼운 산책과 휴식을 확보하세요.`
          : '전반적인 체력 흐름은 무난하나 과로가 겹치면 회복이 더딜 수 있습니다. 식사 시간과 수분 섭취만 규칙적으로 지켜도 컨디션이 살아납니다.',
    },
    {
      label: '귀인운',
      bias: upperMeta.domainBias[4] + (l === 2 ? 5 : m === 2 || m === 4 ? 4 : 0),
      buildAdvice: () =>
        `올해의 귀인은 ${ELEMENT_META[upperMeta.benefitElement].directionKo} 방위나 오래 알고 지낸 윗사람·전문가에게서 다가옵니다. 막힐 땐 혼자 끙끙대지 말고 조언을 구하세요.`,
    },
  ];

  const domains: TojeongDomainFortune[] = domainDefs.map((d, idx) => ({
    label: d.label,
    score: clampScore(
      overallScore + d.bias + (((u * 3 + m * 5 + l * 7 + idx * 11) % 7) - 3),
      40,
      98
    ),
    advice: d.buildAdvice(),
  }));

  const elKey = upperMeta.benefitElement;
  const elMeta = ELEMENT_META[elKey];
  const colorChoice = elMeta.luckyColors[(m + l) % elMeta.luckyColors.length];

  const luckyPrescription: TojeongLuckyPrescription = {
    direction: elMeta.directionKo,
    color: colorChoice.name,
    colorHex: colorChoice.hex,
    element: `${elMeta.labelKo}(${elMeta.labelHanja})`,
    elementKey: elKey,
    actionHint:
      l === 1
        ? `망설이던 일을 오전 시간대에 먼저 착수하고, ${elMeta.directionKo} 방향의 산책이나 공간 배치를 활용해 보세요.`
        : l === 2
          ? `작은 감사 표현과 협업 약속을 먼저 잡으면 막혔던 실마리가 풀립니다. ${colorChoice.name} 소품이 좋은 기운을 보탭니다.`
          : `중요한 결정 전 하루의 여유를 두고 기록으로 정리하세요. ${elMeta.labelKo}(${elMeta.labelHanja})의 차분한 기운이 실수를 막아줍니다.`,
    cautionHint:
      grade === '주의' || m === 3 || m === 6
        ? '감정이 앞선 성급한 계약, 무리한 보증, 밤늦은 과로와 충동 지출을 가장 경계하세요.'
        : '일이 잘 풀릴수록 말수를 아끼고 가까운 사람에게 공을 돌리면 구설 없이 복이 오래 갑니다.',
  };

  const months: TojeongMonthFortune[] = LUNAR_MONTH_FLAVORS.map((flavor, idx) => {
    const monthNum = idx + 1;
    const distFromPeak = Math.min(
      Math.abs(idx - middleMeta.peakMonthOffset),
      12 - Math.abs(idx - middleMeta.peakMonthOffset)
    );
    const waveDelta = Math.round(Math.cos((distFromPeak / 6) * Math.PI) * 11);
    const elemDelta = getElementHarmonyDelta(upperMeta.element, flavor.element);
    const arcTilt =
      l === 1
        ? monthNum <= 6
          ? 4
          : 1
        : l === 2
          ? 2
          : monthNum >= 8
            ? 4
            : -3;
    const fineOffset = ((u * 7 + m * 5 + l * 3 + monthNum * 13) % 7) - 3;

    const mScore = clampScore(
      overallScore + waveDelta + elemDelta + arcTilt + fineOffset,
      42,
      98
    );
    const mGrade = gradeFromScore(mScore);

    const keyword =
      mGrade === '대길'
        ? ['순풍 만범', '귀인 상봉', '재물 개화', '명예 드높음'][
            (monthNum + u) % 4
          ]
        : mGrade === '길'
          ? ['꾸준한 상승', '문서 순조', '인연 화합', '실속 축적'][
              (monthNum + m) % 4
            ]
          : mGrade === '평길'
            ? ['숨 고르기', '기반 정비', '차분한 유지', '내실 다짐'][
                (monthNum + l) % 4
              ]
            : ['구설 주의', '신중 관망', '건강 챙김', '지출 절제'][
                (monthNum + u + l) % 4
              ];

    const poemLine =
      mGrade === '대길'
        ? `${flavor.seasonKo}, ${flavor.imagery} 때를 만나 ${scene.motif}에 맑은 햇살이 가득 비춥니다.`
        : mGrade === '길'
          ? `${flavor.seasonKo}, ${flavor.imagery} 흐름 속에 곁의 도우미가 손을 보태니 일이 한결 가볍습니다.`
          : mGrade === '평길'
            ? `${flavor.seasonKo}, ${flavor.imagery} 마디라 조급함만 버리면 평온히 제 몫을 챙깁니다.`
            : `${flavor.seasonKo}, ${flavor.imagery} 시기이니 한 걸음 물러서서 살피면 큰 탈 없이 지나갑니다.`;

    const advice =
      mGrade === '대길'
        ? `음력 ${monthNum}월은 이 해의 황금 타이밍입니다. 미뤄둔 핵심 계획·협상·지원을 실행에 옮기세요.`
        : mGrade === '길'
          ? `흐름이 순탄하니 사람과의 약속이나 새로운 배움을 넓히면 다음 달의 성과로 이어집니다.`
          : mGrade === '평길'
            ? `무난한 순항 구간입니다. 기존 일정과 건강 루틴을 지키는 데 집중하면 실속이 남습니다.`
            : `새 판을 벌이기보다 계약서·건강·지출 내역을 꼼꼼히 재점검하고 충분한 휴식을 취하세요.`;

    return {
      month: monthNum,
      score: mScore,
      grade: mGrade,
      keyword,
      poemLine,
      advice,
    };
  });

  return {
    gwaeCode,
    upper: u,
    middle: m,
    lower: l,
    gwaeNameKo,
    gwaeNameHanja,
    upperInfo: {
      index: upperMeta.index,
      nameKo: upperMeta.nameKo,
      hanja: upperMeta.hanja,
      trigramSymbol: upperMeta.trigramSymbol,
      nature: upperMeta.nature,
      element: upperMeta.element,
      coreMeaning: upperMeta.coreMeaning,
    },
    middleInfo: {
      index: middleMeta.index,
      nameKo: middleMeta.nameKo,
      hanja: middleMeta.hanja,
      phase: middleMeta.phase,
      coreMeaning: middleMeta.coreMeaning,
    },
    lowerInfo: {
      index: lowerMeta.index,
      nameKo: lowerMeta.nameKo,
      hanja: lowerMeta.hanja,
      arc: lowerMeta.arc,
      coreMeaning: lowerMeta.coreMeaning,
    },
    poeticVerses,
    plainSummary,
    grade,
    overallScore,
    domains,
    luckyPrescription,
    months,
  };
}

/**
 * Calculate authentic 이지함 《토정비결》 144괘 for a given BirthInput and targetYear.
 */
export function calculateTojeong(
  input: BirthInput,
  targetYear: number = new Date().getFullYear()
): TojeongResult {
  const safeTargetYear = Math.max(
    1900,
    Math.min(2100, Math.trunc(Number.isFinite(targetYear) ? targetYear : new Date().getFullYear()))
  );

  const rawBirthYear = Math.max(
    1900,
    Math.min(2100, Math.trunc(Number.isFinite(input.year) ? input.year : 1995))
  );
  const rawBirthMonth = Math.max(
    1,
    Math.min(12, Math.trunc(Number.isFinite(input.month) ? input.month : 1))
  );
  const rawBirthDay = Math.max(
    1,
    Math.min(31, Math.trunc(Number.isFinite(input.day) ? input.day : 1))
  );

  let birthSolarYear: number;
  let birthSolarMonth: number;
  let birthSolarDay: number;
  let lunarBirthYear: number;
  let lunarMonth: number;
  let lunarDay: number;
  let isLeapBirthMonth: boolean;

  if (input.calendarType === 'lunar') {
    const clampedInputLunarDay = Math.min(30, rawBirthDay);
    const solar = lunarToSolar(
      rawBirthYear,
      rawBirthMonth,
      clampedInputLunarDay,
      Boolean(input.isLeapMonth)
    );
    const canonical = solarToLunar(solar.year, solar.month, solar.day);
    birthSolarYear = solar.year;
    birthSolarMonth = solar.month;
    birthSolarDay = solar.day;
    lunarBirthYear = canonical.year;
    lunarMonth = canonical.month;
    lunarDay = canonical.day;
    isLeapBirthMonth = canonical.isLeapMonth;
  } else {
    const daysInSolarMonth = new Date(
      Date.UTC(rawBirthYear, rawBirthMonth, 0)
    ).getUTCDate();
    birthSolarYear = rawBirthYear;
    birthSolarMonth = rawBirthMonth;
    birthSolarDay = Math.min(daysInSolarMonth, rawBirthDay);
    const canonical = solarToLunar(
      birthSolarYear,
      birthSolarMonth,
      birthSolarDay
    );
    lunarBirthYear = canonical.year;
    lunarMonth = canonical.month;
    lunarDay = canonical.day;
    isLeapBirthMonth = canonical.isLeapMonth;
  }

  // 1. Target Year Taese (태세 간지 & 태세수)
  const yearStemIndex = ((safeTargetYear - 4) % 10 + 10) % 10;
  const yearBranchIndex = ((safeTargetYear - 4) % 12 + 12) % 12;
  const taeseNumber =
    TOJEONG_STEM_NUM[yearStemIndex] + TOJEONG_BRANCH_NUM[yearBranchIndex];

  // 2. Birth Lunar Month in Target Year (오호둔법 월건 & 월 대소 29/30일)
  const inMonthStem = ((yearStemIndex % 5) * 2 + 2) % 10;
  const targetMonthStemIndex = (inMonthStem + (lunarMonth - 1)) % 10;
  const targetMonthBranchIndex = (lunarMonth + 1) % 12;
  const wolgeonNumber =
    TOJEONG_STEM_NUM[targetMonthStemIndex] +
    TOJEONG_BRANCH_NUM[targetMonthBranchIndex];

  const entries = getLunarTableEntries(safeTargetYear - 1, safeTargetYear + 1);
  const targetMonthEntry = entries.find(
    (e) =>
      e.lunarYear === safeTargetYear &&
      e.lunarMonth === lunarMonth &&
      !e.isLeapMonth
  );
  const targetMonthDays =
    targetMonthEntry?.days ??
    getLunarMonthDays(safeTargetYear, lunarMonth, false);

  // 3. Birth Lunar Day in Target Year Month (일진 간지 & 일진수)
  const clampedLunarDay = Math.max(1, Math.min(lunarDay, targetMonthDays));
  const targetSolarForDay = lunarToSolar(
    safeTargetYear,
    lunarMonth,
    clampedLunarDay,
    false
  );
  const jdn = gregorianToJdn(
    targetSolarForDay.year,
    targetSolarForDay.month,
    targetSolarForDay.day
  );
  const dayGapjaIndex = ((jdn + 49) % 60 + 60) % 60;
  const targetDayStemIndex = dayGapjaIndex % 10;
  const targetDayBranchIndex = dayGapjaIndex % 12;
  const iljinNumber =
    TOJEONG_STEM_NUM[targetDayStemIndex] +
    TOJEONG_BRANCH_NUM[targetDayBranchIndex];

  // 4. Classical Upper / Middle / Lower calculation
  const koreanAge = Math.max(1, safeTargetYear - birthSolarYear + 1);
  const upper = ((koreanAge + taeseNumber - 1) % 8) + 1;
  const middle = ((targetMonthDays + wolgeonNumber - 1) % 6) + 1;
  const lower = ((clampedLunarDay + iljinNumber - 1) % 3) + 1;

  const taeseGapja = `${STEMS[yearStemIndex].hangul}${BRANCHES[yearBranchIndex].hangul}(${STEMS[yearStemIndex].hanja}${BRANCHES[yearBranchIndex].hanja})`;
  const wolgeonGapja = `${STEMS[targetMonthStemIndex].hangul}${BRANCHES[targetMonthBranchIndex].hangul}(${STEMS[targetMonthStemIndex].hanja}${BRANCHES[targetMonthBranchIndex].hanja})`;
  const iljinGapja = `${SIXTY_GAPJA[dayGapjaIndex].hangul}(${SIXTY_GAPJA[dayGapjaIndex].hanja})`;

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const birthSolarStr = `양력 ${birthSolarYear}.${pad2(birthSolarMonth)}.${pad2(birthSolarDay)}`;
  const lunarBirthStr = `음력 ${lunarBirthYear}.${pad2(lunarMonth)}.${pad2(lunarDay)}${
    isLeapBirthMonth ? ' (윤달)' : ''
  }`;

  const content = buildTojeongGwaeContent(upper, middle, lower);

  return {
    ...content,
    formulaBreakdown: {
      targetYear: safeTargetYear,
      koreanAge,
      birthSolarStr,
      lunarBirthStr,
      lunarMonth,
      clampedLunarDay,
      targetMonthDays,
      taeseNumber,
      wolgeonNumber,
      iljinNumber,
      taeseGapja,
      wolgeonGapja,
      iljinGapja,
      upperFormula: `(${koreanAge} + ${taeseNumber} - 1) % 8 + 1 = ${upper}`,
      middleFormula: `(${targetMonthDays} + ${wolgeonNumber} - 1) % 6 + 1 = ${middle}`,
      lowerFormula: `(${clampedLunarDay} + ${iljinNumber} - 1) % 3 + 1 = ${lower}`,
    },
  };
}

// ============================================================================
// Self-Contained Safe Base64Url Share Codec (?m=tojeong&tj=...)
// ============================================================================

const B64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const MAX_TOJEONG_TOKEN_LEN = 4096;

function sanitizeShortText(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const trip = (b0 << 16) | (b1 << 8) | b2;
    out += B64_ALPHABET[(trip >> 18) & 0x3f];
    out += B64_ALPHABET[(trip >> 12) & 0x3f];
    if (i + 1 < bytes.length) out += B64_ALPHABET[(trip >> 6) & 0x3f];
    if (i + 2 < bytes.length) out += B64_ALPHABET[trip & 0x3f];
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlToBytes(token: string): Uint8Array | null {
  if (
    !token ||
    token.length > MAX_TOJEONG_TOKEN_LEN ||
    !/^[A-Za-z0-9_-]+$/.test(token)
  ) {
    return null;
  }
  const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const mod = b64.length % 4;
  if (mod === 1) return null;
  const padded = mod === 0 ? b64 : b64 + '='.repeat(4 - mod);

  const out: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const c0 = B64_ALPHABET.indexOf(padded[i]);
    const c1 = B64_ALPHABET.indexOf(padded[i + 1]);
    const c2 = padded[i + 2] === '=' ? -1 : B64_ALPHABET.indexOf(padded[i + 2]);
    const c3 = padded[i + 3] === '=' ? -1 : B64_ALPHABET.indexOf(padded[i + 3]);
    if (
      c0 < 0 ||
      c1 < 0 ||
      (padded[i + 2] !== '=' && c2 < 0) ||
      (padded[i + 3] !== '=' && c3 < 0)
    ) {
      return null;
    }
    out.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) out.push(((c1 & 0x0f) << 4) | (c2 >> 2));
    if (c3 >= 0) out.push(((c2 & 0x03) << 6) | c3);
  }
  return new Uint8Array(out);
}

function hasForbiddenPrototypeKeys(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasForbiddenPrototypeKeys(item, depth + 1));
  }
  for (const key of Object.getOwnPropertyNames(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    const child = (value as Record<string, unknown>)[key];
    if (hasForbiddenPrototypeKeys(child, depth + 1)) {
      return true;
    }
  }
  return false;
}

interface CompactTojeongShare {
  v: 1;
  ty: number;
  n: string;
  g: 'm' | 'f';
  c: 's' | 'l';
  lp?: 1;
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  u?: 1;
  ct: string;
  bp?: string;
  lon?: number;
  tz?: number;
  tst: 0 | 1;
  eot?: 0 | 1;
  j: 'y' | 'j';
}

export function encodeTojeongShare(
  input: BirthInput,
  targetYear: number
): string {
  const safeTy = Math.max(
    1900,
    Math.min(2100, Math.round(Number.isFinite(targetYear) ? targetYear : new Date().getFullYear()))
  );
  const compact: CompactTojeongShare = {
    v: 1,
    ty: safeTy,
    n: sanitizeShortText(input.name, 24, '익명'),
    g: input.gender === 'male' ? 'm' : 'f',
    c: input.calendarType === 'lunar' ? 'l' : 's',
    y: Math.min(2100, Math.max(1900, Math.round(input.year || 1995))),
    mo: Math.min(12, Math.max(1, Math.round(input.month || 1))),
    d: Math.min(31, Math.max(1, Math.round(input.day || 1))),
    h: Math.min(23, Math.max(0, Math.round(input.hour ?? 12))),
    mi: Math.min(59, Math.max(0, Math.round(input.minute ?? 0))),
    ct: sanitizeShortText(input.cityId, 32, 'seoul'),
    tst: input.useTrueSolarTime ? 1 : 0,
    j: input.jasiMode === 'jojasi' ? 'j' : 'y',
  };

  if (input.birthPlace && input.birthPlace.trim().length > 0) {
    compact.bp = sanitizeShortText(input.birthPlace, 48, '서울');
  }
  if (
    typeof input.birthLongitude === 'number' &&
    Number.isFinite(input.birthLongitude) &&
    input.birthLongitude >= -180 &&
    input.birthLongitude <= 180
  ) {
    compact.lon = Number(input.birthLongitude.toFixed(3));
  }
  if (
    typeof input.birthUtcOffsetMinutes === 'number' &&
    Number.isFinite(input.birthUtcOffsetMinutes) &&
    input.birthUtcOffsetMinutes >= -720 &&
    input.birthUtcOffsetMinutes <= 840
  ) {
    compact.tz = Math.round(input.birthUtcOffsetMinutes);
  }
  if (input.isLeapMonth) compact.lp = 1;
  if (input.unknownTime) compact.u = 1;
  if (input.useEquationOfTime !== undefined) {
    compact.eot = input.useEquationOfTime ? 1 : 0;
  }

  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeTojeongShare(
  token: string
): { input: BirthInput; targetYear: number } | null {
  try {
    if (typeof token !== 'string') return null;
    const trimmed = token.trim();
    const bytes = base64UrlToBytes(trimmed);
    if (!bytes || bytes.length > MAX_TOJEONG_TOKEN_LEN) return null;

    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (!json || json.length > MAX_TOJEONG_TOKEN_LEN) return null;

    const parsed: unknown = JSON.parse(json);
    if (
      parsed === null ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      hasForbiddenPrototypeKeys(parsed)
    ) {
      return null;
    }

    const obj = parsed as Partial<CompactTojeongShare>;
    if (obj.v !== 1) return null;

    if (
      typeof obj.ty !== 'number' ||
      typeof obj.y !== 'number' ||
      typeof obj.mo !== 'number' ||
      typeof obj.d !== 'number' ||
      typeof obj.h !== 'number' ||
      typeof obj.mi !== 'number' ||
      !Number.isFinite(obj.ty) ||
      !Number.isFinite(obj.y) ||
      !Number.isFinite(obj.mo) ||
      !Number.isFinite(obj.d) ||
      !Number.isFinite(obj.h) ||
      !Number.isFinite(obj.mi)
    ) {
      return null;
    }

    const targetYear = Math.round(obj.ty);
    const year = Math.round(obj.y);
    const month = Math.round(obj.mo);
    const day = Math.round(obj.d);
    const hour = Math.round(obj.h);
    const minute = Math.round(obj.mi);

    if (
      targetYear < 1900 ||
      targetYear > 2100 ||
      year < 1900 ||
      year > 2100 ||
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31 ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      return null;
    }

    const birthPlace =
      typeof obj.bp === 'string' && obj.bp.trim().length > 0
        ? sanitizeShortText(obj.bp, 48, '서울')
        : undefined;
    const birthLongitude =
      typeof obj.lon === 'number' &&
      Number.isFinite(obj.lon) &&
      obj.lon >= -180 &&
      obj.lon <= 180
        ? obj.lon
        : undefined;
    const birthUtcOffsetMinutes =
      typeof obj.tz === 'number' &&
      Number.isFinite(obj.tz) &&
      obj.tz >= -720 &&
      obj.tz <= 840
        ? Math.round(obj.tz)
        : undefined;

    const input: BirthInput = {
      id: `tojeong-shared-${trimmed.slice(0, 10)}`,
      name: sanitizeShortText(obj.n, 24, '공유된 명식'),
      gender: obj.g === 'm' ? 'male' : 'female',
      calendarType: obj.c === 'l' ? 'lunar' : 'solar',
      isLeapMonth: obj.lp === 1,
      year,
      month,
      day,
      hour,
      minute,
      unknownTime: obj.u === 1,
      cityId: sanitizeShortText(obj.ct, 32, 'seoul'),
      birthPlace,
      birthLongitude,
      birthUtcOffsetMinutes,
      useTrueSolarTime: obj.tst !== 0,
      useEquationOfTime: obj.eot === 1,
      jasiMode: obj.j === 'j' ? 'jojasi' : 'yajasi',
    };

    return { input, targetYear };
  } catch {
    return null;
  }
}
