/**
 * 만세력(萬歲曆) 달력 · 택일 · 12시진 · 24절기 · 양음력 변환 · 60갑자 검색 ·
 * 대운→세운→월운 드릴다운 · URL 공유 코덱.
 *
 * Pure TypeScript, zero dependencies. All astronomy is delegated to the verified
 * `solarTerms` (Meeus apparent solar longitude) and `lunarTable` (Meeus new moons)
 * modules. All civil dates/times are expressed in KST (UTC+9).
 *
 * Conventions
 * - Day pillar (일진): JDN-based, ((JDN + 49) mod 60), identical to `manseryeok.ts`.
 * - Year/Month pillars of a calendar day are evaluated at the END of that KST day,
 *   so a 절입일 (e.g. 입춘 당일) already shows the new 월건/세차 — the traditional
 *   printed-만세력 convention. This also reproduces the 12건제 "절입일 중복" rule.
 */
import type {
  BirthInput,
  ElementKey,
  MonthlyFortune,
  SajuResult,
  SewoonYear,
} from '../types/saju';
import { isSafeShareToken, safeJsonParse, sanitizeUserText } from '../security/sanitize';
import {
  BRANCHES,
  SIXTY_GAPJA,
  SOLAR_TERMS,
  SOLAR_TERM_INDEX,
  STEMS,
  getTenGodForBranch,
  getTenGodForStem,
  getTwelveStage,
} from './constants';
import { calculateMonthlyFortune, calculateSewoon } from './daewoon';
import { getLeapMonthOfYear, getLunarMonthDays, lunarToSolar, solarToLunar } from './lunarTable';
import { getNayeum } from './sajuDeepAnalysis';
import type { NayeumInfo } from './sajuDeepAnalysis';
import { getSolarTermContext, getSolarTermTime, gregorianToJdn, jdnToGregorian } from './solarTerms';

// ============================================================================
// Types
// ============================================================================

export const MANSERYEOK_MIN_YEAR = 1900;
export const MANSERYEOK_MAX_YEAR = 2100;
export const MANSERYEOK_SHARE_MAX_LENGTH = 1024;

export interface ManseryeokSolarDate {
  year: number;
  month: number;
  day: number;
}

export interface ManseryeokLunarDate {
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
  /** e.g. "3.15" or "윤4.1" */
  label: string;
}

export interface ManseryeokGapja {
  index: number;
  stemIndex: number;
  branchIndex: number;
  hanja: string;
  korean: string;
  stemElement: ElementKey;
  branchElement: ElementKey;
  nayeumName: string;
}

export type OfficerQuality = '길' | '평' | '흉';
export type TaekilSuitability = '길' | '보통' | '주의';
export type TaekilPurpose = '이사' | '계약' | '혼인' | '개업';

export interface TwelveOfficerInfo {
  /** 0 = 건(建) .. 11 = 폐(閉) */
  index: number;
  name: string;
  hanja: string;
  quality: OfficerQuality;
  summary: string;
}

export interface TwelveOfficerDetail extends TwelveOfficerInfo {
  suitability: Record<TaekilPurpose, TaekilSuitability>;
}

export interface DaySolarTermMark {
  name: string;
  hanja: string;
  /** exact KST "HH:MM" */
  timeKst: string;
  isJie: boolean;
}

export type UserRelationTag = '합' | '충' | '귀인' | '평';

export interface UserDayRelation {
  stemTenGod: string;
  branchTenGod: string;
  twelveStage: string;
  relationTag: UserRelationTag;
  score: number;
}

export interface ManseryeokDayCell {
  solar: ManseryeokSolarDate;
  lunar: ManseryeokLunarDate;
  /** 0 = Sunday .. 6 = Saturday */
  weekday: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  dayGapja: ManseryeokGapja;
  solarTerm?: DaySolarTermMark;
  isSonEomneunNal: boolean;
  twelveOfficer: TwelveOfficerInfo;
  userRelation?: UserDayRelation;
}

export interface ManseryeokMonth {
  year: number;
  month: number;
  /** 세차 at mid-month (15th, end of day KST), 입춘 기준 */
  yearGapja: ManseryeokGapja;
  /** 월건 at mid-month (15th, end of day KST), 절입 기준 */
  monthGapja: ManseryeokGapja;
  solarTermsInMonth: YearSolarTerm[];
  /** 42 cells, 6 weeks, Sunday-start */
  days: ManseryeokDayCell[];
}

export interface YearSolarTerm {
  /** SOLAR_TERMS index (0 = 춘분 0° .. 23 = 경칩 345°) */
  index: number;
  /** chronological order within the year (0 = 소한 .. 23 = 동지) */
  order: number;
  name: string;
  hanja: string;
  longitudeDeg: number;
  dateKst: string;
  timeKst: string;
  isJie: boolean;
  /** e.g. "인월" — the 절기-month this term belongs to */
  monthBranchKo: string;
  /** exact instant (UTC ms) */
  timestamp: number;
}

export interface TwentyEightMansion {
  /** 0 = 각(角) .. 27 = 진(軫) */
  index: number;
  name: string;
  hanja: string;
  animal: string;
  /** 七曜: 목·금·토·일·월·화·수 */
  element: string;
  quality: OfficerQuality;
  summary: string;
}

export interface HourPillar {
  branchIndex: number;
  branchKo: string;
  branchHanja: string;
  /** KST wall clock range (Korea uses the 30-minute shifted 시진 boundary) */
  timeRange: string;
  gapjaKo: string;
  gapjaHanja: string;
  stemElement: ElementKey;
  branchElement: ElementKey;
  tenGod?: string;
  /** 황도시(黃道時) 여부 */
  isAuspicious: boolean;
  /** 12 황흑도신 name (청룡·명당·…) */
  hourGod: string;
}

export interface ManseryeokSolarTermContext {
  currentTermName: string;
  activeJieTermName: string;
  prevJieDateKst: string;
  nextJieDateKst: string;
  termToday?: DaySolarTermMark;
}

export interface ManseryeokDayDetail {
  solar: ManseryeokSolarDate;
  lunar: ManseryeokLunarDate;
  weekday: number;
  weekdayKo: string;
  yearGapja: ManseryeokGapja;
  monthGapja: ManseryeokGapja;
  dayGapja: ManseryeokGapja;
  nayeum: NayeumInfo;
  solarTermContext: ManseryeokSolarTermContext;
  isSonEomneunNal: boolean;
  twelveOfficer: TwelveOfficerDetail;
  twentyEightMansion: TwentyEightMansion;
  hourPillars: HourPillar[];
  userRelation?: UserDayRelation;
}

export interface CalendarConversionParams {
  direction: 'solar-to-lunar' | 'lunar-to-solar';
  year: number;
  month: number;
  day: number;
  isLeapMonth?: boolean;
}

export interface CalendarConversionResult {
  solar: ManseryeokSolarDate;
  lunar: ManseryeokLunarDate;
  weekday: number;
  weekdayKo: string;
  dayGapja: ManseryeokGapja;
  yearGapja: ManseryeokGapja;
  monthGapja: ManseryeokGapja;
  isSonEomneunNal: boolean;
  /** 24절기 in effect at the end of that KST day */
  solarTermName: string;
  /** true when the input was clamped / leap flag dropped */
  adjusted: boolean;
}

export interface GapjaSearchHit {
  solar: ManseryeokSolarDate;
  lunar: ManseryeokLunarDate;
  weekday: number;
  weekdayKo: string;
  isSonEomneunNal: boolean;
  twelveOfficer: TwelveOfficerInfo;
}

// ============================================================================
// Static tables
// ============================================================================

const KST_OFFSET_MS = 9 * 3600000;
const WEEKDAY_KO = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'] as const;

const OFFICERS: ReadonlyArray<{
  name: string;
  hanja: string;
  quality: OfficerQuality;
  summary: string;
  suit: [TaekilSuitability, TaekilSuitability, TaekilSuitability, TaekilSuitability]; // 이사·계약·혼인·개업
}> = [
  { name: '건', hanja: '建', quality: '평', summary: '기운이 처음 서는 날. 출행·취임·새 계획의 시작에 좋으나 흙을 다루는 공사는 삼갑니다.', suit: ['주의', '보통', '주의', '길'] },
  { name: '제', hanja: '除', quality: '길', summary: '묵은 것을 덜어내는 날. 청소·치료·정리와 새 터로 옮기는 일에 좋습니다.', suit: ['길', '보통', '보통', '보통'] },
  { name: '만', hanja: '滿', quality: '평', summary: '가득 차는 날. 재물을 들이고 가게를 여는 일에 좋으나 과욕은 경계합니다.', suit: ['보통', '길', '보통', '길'] },
  { name: '평', hanja: '平', quality: '평', summary: '평탄한 날. 보수·정비 등 일상적인 일은 무난하고 큰 일은 보통입니다.', suit: ['보통', '보통', '보통', '보통'] },
  { name: '정', hanja: '定', quality: '길', summary: '안정되는 날. 혼인·계약·약속을 굳히는 일에 특히 좋습니다.', suit: ['보통', '길', '길', '길'] },
  { name: '집', hanja: '執', quality: '길', summary: '붙잡아 지키는 날. 집 짓기·수리·약속 이행에 좋고 이동은 신중히 합니다.', suit: ['주의', '보통', '보통', '보통'] },
  { name: '파', hanja: '破', quality: '흉', summary: '깨뜨리는 날. 철거·해체 외의 큰 일은 피하는 것이 좋습니다.', suit: ['주의', '주의', '주의', '주의'] },
  { name: '위', hanja: '危', quality: '길', summary: '높고 위태로운 날. 제사·기도·침상 정비는 좋으나 높은 곳·먼 길은 조심합니다.', suit: ['주의', '보통', '보통', '주의'] },
  { name: '성', hanja: '成', quality: '길', summary: '이루어지는 날. 대부분의 경사와 시작에 두루 좋은 대길일입니다.', suit: ['길', '길', '길', '길'] },
  { name: '수', hanja: '收', quality: '평', summary: '거두어들이는 날. 수금·수확·저축에 좋고 새로 벌이는 일은 보통입니다.', suit: ['보통', '길', '보통', '보통'] },
  { name: '개', hanja: '開', quality: '길', summary: '열리는 날. 개업·입학·이사·혼인 등 새 문을 여는 일에 길합니다.', suit: ['길', '길', '길', '길'] },
  { name: '폐', hanja: '閉', quality: '흉', summary: '닫히는 날. 제방 쌓기·마무리 외에 새로 여는 일은 피합니다.', suit: ['주의', '주의', '주의', '주의'] },
];

const MANSIONS: ReadonlyArray<Omit<TwentyEightMansion, 'index'>> = [
  { name: '각', hanja: '角', animal: '교룡(蛟)', element: '목', quality: '길', summary: '혼인·의례·건축에 길한 동방 첫 별자리입니다.' },
  { name: '항', hanja: '亢', animal: '용(龍)', element: '금', quality: '흉', summary: '혼인·건축은 삼가고 신중함이 필요한 날입니다.' },
  { name: '저', hanja: '氐', animal: '담비(貉)', element: '토', quality: '흉', summary: '큰 공사와 장례는 피하고 내실을 다지는 날입니다.' },
  { name: '방', hanja: '房', animal: '토끼(兔)', element: '일', quality: '길', summary: '혼인·이사·개업에 두루 길한 날입니다.' },
  { name: '심', hanja: '心', animal: '여우(狐)', element: '월', quality: '흉', summary: '구설과 다툼을 조심하고 큰 결정을 미루는 날입니다.' },
  { name: '미', hanja: '尾', animal: '호랑이(虎)', element: '화', quality: '길', summary: '건축·혼인·문 여는 일에 길한 날입니다.' },
  { name: '기', hanja: '箕', animal: '표범(豹)', element: '수', quality: '길', summary: '재물을 모으고 건축하는 일에 길한 날입니다.' },
  { name: '두', hanja: '斗', animal: '해태(獬)', element: '목', quality: '길', summary: '건축·재물·학업에 길한 북방 첫 별자리입니다.' },
  { name: '우', hanja: '牛', animal: '소(牛)', element: '금', quality: '흉', summary: '혼인과 큰 거래는 피하고 꾸준함을 지키는 날입니다.' },
  { name: '여', hanja: '女', animal: '박쥐(蝠)', element: '토', quality: '흉', summary: '다툼과 소송을 조심하고 조용히 보내는 날입니다.' },
  { name: '허', hanja: '虛', animal: '쥐(鼠)', element: '일', quality: '흉', summary: '허전하고 새는 기운. 큰 지출과 시작을 미룹니다.' },
  { name: '위', hanja: '危', animal: '제비(燕)', element: '월', quality: '흉', summary: '높은 곳과 먼 길을 조심하는 날입니다.' },
  { name: '실', hanja: '室', animal: '돼지(猪)', element: '화', quality: '길', summary: '집짓기·혼인·이사 등 집안일에 크게 길합니다.' },
  { name: '벽', hanja: '壁', animal: '수달(㺄)', element: '수', quality: '길', summary: '혼인·건축·문서 일에 길한 날입니다.' },
  { name: '규', hanja: '奎', animal: '이리(狼)', element: '목', quality: '평', summary: '여행·출행은 무난하나 개업은 신중히 합니다.' },
  { name: '루', hanja: '婁', animal: '개(狗)', element: '금', quality: '길', summary: '혼인·건축·계약에 길한 날입니다.' },
  { name: '위', hanja: '胃', animal: '꿩(雉)', element: '토', quality: '길', summary: '재물과 수확, 혼인에 길한 날입니다.' },
  { name: '묘', hanja: '昴', animal: '닭(鷄)', element: '일', quality: '흉', summary: '혼인과 큰 공사를 삼가는 날입니다.' },
  { name: '필', hanja: '畢', animal: '까마귀(烏)', element: '월', quality: '길', summary: '건축·혼인·전답 일에 길한 날입니다.' },
  { name: '자', hanja: '觜', animal: '원숭이(猴)', element: '화', quality: '흉', summary: '장례 외의 큰 일은 피하는 날입니다.' },
  { name: '삼', hanja: '參', animal: '유인원(猿)', element: '수', quality: '길', summary: '출행·건축·거래에 길한 날입니다.' },
  { name: '정', hanja: '井', animal: '들개(犴)', element: '목', quality: '길', summary: '파종·건축·문서에 길한 남방 첫 별자리입니다.' },
  { name: '귀', hanja: '鬼', animal: '양(羊)', element: '금', quality: '평', summary: '제사·장례는 무난하나 혼인과 건축은 삼갑니다.' },
  { name: '류', hanja: '柳', animal: '노루(獐)', element: '토', quality: '흉', summary: '시비와 손재를 조심하는 날입니다.' },
  { name: '성', hanja: '星', animal: '말(馬)', element: '일', quality: '흉', summary: '혼인은 피하고 차분히 보내는 날입니다.' },
  { name: '장', hanja: '張', animal: '사슴(鹿)', element: '월', quality: '길', summary: '혼인·개업·제사에 두루 길한 날입니다.' },
  { name: '익', hanja: '翼', animal: '뱀(蛇)', element: '화', quality: '흉', summary: '먼 길과 큰 건축을 삼가는 날입니다.' },
  { name: '진', hanja: '軫', animal: '지렁이(蚓)', element: '수', quality: '길', summary: '출행·혼인·건축에 길한 날입니다.' },
];

const HOUR_GODS = ['청룡', '명당', '천형', '주작', '금궤', '천덕', '백호', '옥당', '천뢰', '현무', '사명', '구진'] as const;
const YELLOW_PATH_OFFSETS = new Set([0, 1, 4, 5, 7, 10]);

const HOUR_RANGES = [
  '23:30~01:30', '01:30~03:30', '03:30~05:30', '05:30~07:30', '07:30~09:30', '09:30~11:30',
  '11:30~13:30', '13:30~15:30', '15:30~17:30', '17:30~19:30', '19:30~21:30', '21:30~23:30',
] as const;

/** 천을귀인 branches keyed by day-master stem index */
const NOBLE_BRANCHES: readonly (readonly number[])[] = [
  [1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [3, 5], [3, 5],
];

// ============================================================================
// Internal helpers
// ============================================================================

const pad2 = (n: number): string => String(n).padStart(2, '0');

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.trunc(value)));
}

function assertFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`${label} must be a finite number`);
  }
  return value;
}

function daysInSolarMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function clampYear(year: number): number {
  return clampInt(year, MANSERYEOK_MIN_YEAR, MANSERYEOK_MAX_YEAR);
}

function weekdayOfJdn(jdn: number): number {
  return mod(jdn + 1, 7);
}

function dayGapjaIndexOfJdn(jdn: number): number {
  return mod(jdn + 49, 60);
}

function toGapja(index: number): ManseryeokGapja {
  const g = SIXTY_GAPJA[mod(index, 60)];
  return {
    index: g.index,
    stemIndex: g.stemIndex,
    branchIndex: g.branchIndex,
    hanja: g.hanja,
    korean: g.hangul,
    stemElement: g.stem.element,
    branchElement: g.branch.element,
    nayeumName: getNayeum(g.stemIndex, g.branchIndex).nameKo,
  };
}

/** 60-gapja index from (stem, branch) — assumes matching parity. */
function gapjaFromStemBranch(stemIndex: number, branchIndex: number): number {
  // CRT: index ≡ stem (mod 10), index ≡ branch (mod 12)
  for (let i = stemIndex; i < 60; i += 10) {
    if (i % 12 === branchIndex) return i;
  }
  return 0;
}

function formatKst(ms: number): { dateKst: string; timeKst: string; y: number; m: number; d: number } {
  // round to the nearest minute (KASI publication convention)
  const rounded = Math.round(ms / 60000) * 60000;
  const k = new Date(rounded + KST_OFFSET_MS);
  const y = k.getUTCFullYear();
  const m = k.getUTCMonth() + 1;
  const d = k.getUTCDate();
  return {
    dateKst: `${y}-${pad2(m)}-${pad2(d)}`,
    timeKst: `${pad2(k.getUTCHours())}:${pad2(k.getUTCMinutes())}`,
    y,
    m,
    d,
  };
}

/** UTC instant of 23:59:59.999 KST for the given civil date. */
function kstEndOfDayUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999) - KST_OFFSET_MS);
}

function lunarLabel(month: number, day: number, isLeap: boolean): string {
  return `${isLeap ? '윤' : ''}${month}.${day}`;
}

function toLunar(year: number, month: number, day: number): ManseryeokLunarDate {
  const l = solarToLunar(year, month, day);
  return {
    year: l.year,
    month: l.month,
    day: l.day,
    isLeapMonth: l.isLeapMonth,
    label: lunarLabel(l.month, l.day, l.isLeapMonth),
  };
}

function isSonEomneun(lunarDay: number): boolean {
  const r = lunarDay % 10;
  return r === 9 || r === 0;
}

interface DayPillarsAtEnd {
  yearGapja: ManseryeokGapja;
  monthGapja: ManseryeokGapja;
  monthBranchIndex: number;
  ctx: ReturnType<typeof getSolarTermContext>;
}

function getYearMonthPillars(year: number, month: number, day: number): DayPillarsAtEnd {
  const at = kstEndOfDayUtc(year, month, day);
  const ipchun = getSolarTermTime(year, SOLAR_TERM_INDEX.IPCHUN);
  const sajuYear = at.getTime() < ipchun.getTime() ? year - 1 : year;
  const yearStem = mod(sajuYear - 4, 10);
  const yearBranch = mod(sajuYear - 4, 12);
  const ctx = getSolarTermContext(at);
  const monthBranchIndex = ctx.monthBranchIndex;
  const inMonthStem = ((yearStem % 5) * 2 + 2) % 10;
  const monthStem = (inMonthStem + mod(monthBranchIndex - 2, 12)) % 10;
  return {
    yearGapja: toGapja(gapjaFromStemBranch(yearStem, yearBranch)),
    monthGapja: toGapja(gapjaFromStemBranch(monthStem, monthBranchIndex)),
    monthBranchIndex,
    ctx,
  };
}

function officerBase(monthBranchIndex: number, dayBranchIndex: number): TwelveOfficerInfo {
  const index = mod(dayBranchIndex - monthBranchIndex, 12);
  const o = OFFICERS[index];
  return { index, name: o.name, hanja: o.hanja, quality: o.quality, summary: o.summary };
}

function officerDetail(monthBranchIndex: number, dayBranchIndex: number): TwelveOfficerDetail {
  const base = officerBase(monthBranchIndex, dayBranchIndex);
  const s = OFFICERS[base.index].suit;
  return { ...base, suitability: { 이사: s[0], 계약: s[1], 혼인: s[2], 개업: s[3] } };
}

const yearTermCache = new Map<number, YearSolarTerm[]>();

function termsByKstDate(years: number[]): Map<string, YearSolarTerm> {
  const map = new Map<string, YearSolarTerm>();
  for (const y of years) {
    if (y < MANSERYEOK_MIN_YEAR - 1 || y > MANSERYEOK_MAX_YEAR + 1) continue;
    for (const t of computeYearSolarTerms(y)) map.set(t.dateKst, t);
  }
  return map;
}

function computeYearSolarTerms(year: number): YearSolarTerm[] {
  const cached = yearTermCache.get(year);
  if (cached) return cached;
  // chronological order within a Gregorian year: 소한(19) .. 경칩(23), 춘분(0) .. 동지(18)
  const order = [19, 20, 21, 22, 23, ...Array.from({ length: 19 }, (_, i) => i)];
  const list = order.map((termIndex, orderIdx) => {
    const meta = SOLAR_TERMS[termIndex];
    const ts = getSolarTermTime(year, termIndex).getTime();
    const f = formatKst(ts);
    const jieMeta = meta.isJie ? meta : SOLAR_TERMS[mod(termIndex - 1, 24)];
    const branch = BRANCHES[jieMeta.monthBranchIndex ?? 2];
    return {
      index: termIndex,
      order: orderIdx,
      name: meta.name,
      hanja: meta.hanja,
      longitudeDeg: meta.longitudeDeg,
      dateKst: f.dateKst,
      timeKst: f.timeKst,
      isJie: meta.isJie,
      monthBranchKo: `${branch.hangul}월`,
      timestamp: ts,
    } satisfies YearSolarTerm;
  });
  yearTermCache.set(year, list);
  return list;
}

function toTermMark(t: YearSolarTerm): DaySolarTermMark {
  return { name: t.name, hanja: t.hanja, timeKst: t.timeKst, isJie: t.isJie };
}

function computeUserRelation(dayGapjaIndex: number, saju: SajuResult): UserDayRelation {
  const stem = STEMS[dayGapjaIndex % 10];
  const branch = BRANCHES[dayGapjaIndex % 12];
  const dm = saju.dayMaster;
  const natalDayBranch = saju.pillars.day.branch.index;

  const isClash = mod(branch.index - natalDayBranch, 12) === 6;
  const isNoble = (NOBLE_BRANCHES[dm.index] ?? []).includes(branch.index);
  const isSixHarmony = mod(branch.index + natalDayBranch, 12) === 1; // 자축·인해·묘술·진유·사신·오미
  const isStemCombine = Math.abs(stem.index - dm.index) === 5;

  const relationTag: UserRelationTag = isClash
    ? '충'
    : isNoble
    ? '귀인'
    : isSixHarmony || isStemCombine
    ? '합'
    : '평';

  const { primary, secondary, avoidElement } = saju.yongshin;
  let score = 62;
  if (stem.element === primary) score += 16;
  else if (stem.element === secondary) score += 10;
  else if (stem.element === avoidElement) score -= 14;
  if (branch.element === primary) score += 18;
  else if (branch.element === secondary) score += 12;
  else if (branch.element === avoidElement) score -= 15;
  if (relationTag === '귀인') score += 9;
  else if (relationTag === '합') score += 7;
  else if (relationTag === '충') score -= 8;

  return {
    stemTenGod: getTenGodForStem(dm, stem),
    branchTenGod: getTenGodForBranch(dm, branch),
    twelveStage: getTwelveStage(dm.index, branch.index),
    relationTag,
    score: Math.max(35, Math.min(96, Math.round(score))),
  };
}

function todayKst(now: Date): ManseryeokSolarDate {
  const k = new Date(now.getTime() + KST_OFFSET_MS);
  return { year: k.getUTCFullYear(), month: k.getUTCMonth() + 1, day: k.getUTCDate() };
}

// ============================================================================
// 1. Month grid
// ============================================================================

export function buildManseryeokMonth(
  year: number,
  month: number,
  referenceSaju?: SajuResult,
  options: { today?: Date } = {}
): ManseryeokMonth {
  const y = clampYear(assertFiniteNumber(year, 'year'));
  const m = clampInt(assertFiniteNumber(month, 'month'), 1, 12);

  const firstJdn = gregorianToJdn(y, m, 1);
  const startJdn = firstJdn - weekdayOfJdn(firstJdn);
  const today = todayKst(options.today ?? new Date());
  const termMap = termsByKstDate([y - 1, y, y + 1]);

  const days: ManseryeokDayCell[] = [];
  for (let i = 0; i < 42; i++) {
    const jdn = startJdn + i;
    const solar = jdnToGregorian(jdn);
    const gIdx = dayGapjaIndexOfJdn(jdn);
    const lunar = toLunar(solar.year, solar.month, solar.day);
    const { monthBranchIndex } = getYearMonthPillars(solar.year, solar.month, solar.day);
    const dateKey = `${solar.year}-${pad2(solar.month)}-${pad2(solar.day)}`;
    const term = termMap.get(dateKey);

    const cell: ManseryeokDayCell = {
      solar,
      lunar,
      weekday: weekdayOfJdn(jdn),
      isCurrentMonth: solar.year === y && solar.month === m,
      isToday:
        solar.year === today.year && solar.month === today.month && solar.day === today.day,
      dayGapja: toGapja(gIdx),
      isSonEomneunNal: isSonEomneun(lunar.day),
      twelveOfficer: officerBase(monthBranchIndex, gIdx % 12),
    };
    if (term) cell.solarTerm = toTermMark(term);
    if (referenceSaju) cell.userRelation = computeUserRelation(gIdx, referenceSaju);
    days.push(cell);
  }

  const mid = getYearMonthPillars(y, m, 15);
  const solarTermsInMonth = computeYearSolarTerms(y).filter((t) =>
    t.dateKst.startsWith(`${y}-${pad2(m)}-`)
  );

  return {
    year: y,
    month: m,
    yearGapja: mid.yearGapja,
    monthGapja: mid.monthGapja,
    solarTermsInMonth,
    days,
  };
}

// ============================================================================
// 2. Daily sheet
// ============================================================================

function getTwentyEightMansion(jdn: number): TwentyEightMansion {
  // (JDN + 11) mod 28, 각(角)=0. Satisfies the 七曜 rule: 각=목요일, 방=일요일, 허=일요일 …
  const index = mod(jdn + 11, 28);
  return { index, ...MANSIONS[index] };
}

function buildHourPillars(dayStemIndex: number, dayBranchIndex: number, saju?: SajuResult): HourPillar[] {
  const ziStem = ((dayStemIndex % 5) * 2) % 10; // 오서둔법(五鼠遁法)
  const qinglongStart = ((dayBranchIndex % 6) * 2 + 8) % 12; // 청룡 starting branch
  return BRANCHES.map((branch, b) => {
    const stem = STEMS[(ziStem + b) % 10];
    const godOffset = mod(b - qinglongStart, 12);
    const hp: HourPillar = {
      branchIndex: b,
      branchKo: `${branch.hangul}시`,
      branchHanja: `${branch.hanja}時`,
      timeRange: HOUR_RANGES[b],
      gapjaKo: `${stem.hangul}${branch.hangul}`,
      gapjaHanja: `${stem.hanja}${branch.hanja}`,
      stemElement: stem.element,
      branchElement: branch.element,
      isAuspicious: YELLOW_PATH_OFFSETS.has(godOffset),
      hourGod: HOUR_GODS[godOffset],
    };
    if (saju) hp.tenGod = getTenGodForStem(saju.dayMaster, stem);
    return hp;
  });
}

function normalizeSolarInput(year: number, month: number, day: number): { y: number; m: number; d: number; adjusted: boolean } {
  assertFiniteNumber(year, 'year');
  assertFiniteNumber(month, 'month');
  assertFiniteNumber(day, 'day');
  const y = clampYear(year);
  const m = clampInt(month, 1, 12);
  const d = clampInt(day, 1, daysInSolarMonth(y, m));
  return { y, m, d, adjusted: y !== year || m !== month || d !== day };
}

export function getManseryeokDayDetail(
  year: number,
  month: number,
  day: number,
  referenceSaju?: SajuResult
): ManseryeokDayDetail {
  const { y, m, d } = normalizeSolarInput(year, month, day);
  const jdn = gregorianToJdn(y, m, d);
  const gIdx = dayGapjaIndexOfJdn(jdn);
  const weekday = weekdayOfJdn(jdn);
  const lunar = toLunar(y, m, d);
  const pillars = getYearMonthPillars(y, m, d);
  const dateKey = `${y}-${pad2(m)}-${pad2(d)}`;
  const term = computeYearSolarTerms(y).find((t) => t.dateKst === dateKey);

  const solarTermContext: ManseryeokSolarTermContext = {
    currentTermName: pillars.ctx.currentTermName,
    activeJieTermName: pillars.ctx.activeJieTermName,
    prevJieDateKst: formatKst(pillars.ctx.prevJieDate.getTime()).dateKst,
    nextJieDateKst: formatKst(pillars.ctx.nextJieDate.getTime()).dateKst,
  };
  if (term) solarTermContext.termToday = toTermMark(term);

  const detail: ManseryeokDayDetail = {
    solar: { year: y, month: m, day: d },
    lunar,
    weekday,
    weekdayKo: WEEKDAY_KO[weekday],
    yearGapja: pillars.yearGapja,
    monthGapja: pillars.monthGapja,
    dayGapja: toGapja(gIdx),
    nayeum: getNayeum(gIdx % 10, gIdx % 12),
    solarTermContext,
    isSonEomneunNal: isSonEomneun(lunar.day),
    twelveOfficer: officerDetail(pillars.monthBranchIndex, gIdx % 12),
    twentyEightMansion: getTwentyEightMansion(jdn),
    hourPillars: buildHourPillars(gIdx % 10, gIdx % 12, referenceSaju),
  };
  if (referenceSaju) detail.userRelation = computeUserRelation(gIdx, referenceSaju);
  return detail;
}

// ============================================================================
// 3. 24 solar terms of a year
// ============================================================================

export function getYearSolarTerms(year: number): YearSolarTerm[] {
  const y = clampYear(assertFiniteNumber(year, 'year'));
  return computeYearSolarTerms(y).map((t) => ({ ...t }));
}

// ============================================================================
// 4. Solar <-> Lunar conversion
// ============================================================================

export function convertCalendarDate(params: CalendarConversionParams): CalendarConversionResult {
  if (!params || (params.direction !== 'solar-to-lunar' && params.direction !== 'lunar-to-solar')) {
    throw new RangeError('direction must be "solar-to-lunar" or "lunar-to-solar"');
  }
  assertFiniteNumber(params.year, 'year');
  assertFiniteNumber(params.month, 'month');
  assertFiniteNumber(params.day, 'day');

  let solar: ManseryeokSolarDate;
  let adjusted = false;

  if (params.direction === 'solar-to-lunar') {
    const n = normalizeSolarInput(params.year, params.month, params.day);
    solar = { year: n.y, month: n.m, day: n.d };
    adjusted = n.adjusted;
  } else {
    const ly = clampYear(params.year);
    const lm = clampInt(params.month, 1, 12);
    const wantLeap = Boolean(params.isLeapMonth);
    const leap = wantLeap && getLeapMonthOfYear(ly) === lm;
    const maxDay = getLunarMonthDays(ly, lm, leap);
    const ld = clampInt(params.day, 1, maxDay);
    adjusted =
      ly !== params.year || lm !== params.month || ld !== params.day || leap !== wantLeap;
    solar = lunarToSolar(ly, lm, ld, leap);
  }

  const jdn = gregorianToJdn(solar.year, solar.month, solar.day);
  const weekday = weekdayOfJdn(jdn);
  const lunar = toLunar(solar.year, solar.month, solar.day);
  const pillars = getYearMonthPillars(solar.year, solar.month, solar.day);

  return {
    solar,
    lunar,
    weekday,
    weekdayKo: WEEKDAY_KO[weekday],
    dayGapja: toGapja(dayGapjaIndexOfJdn(jdn)),
    yearGapja: pillars.yearGapja,
    monthGapja: pillars.monthGapja,
    isSonEomneunNal: isSonEomneun(lunar.day),
    solarTermName: pillars.ctx.currentTermName,
    adjusted,
  };
}

// ============================================================================
// 5. 60-Gapja day finder
// ============================================================================

export function searchDaysByGapja(year: number, gapjaIndex: number): GapjaSearchHit[] {
  const y = clampYear(assertFiniteNumber(year, 'year'));
  const target = mod(Math.trunc(assertFiniteNumber(gapjaIndex, 'gapjaIndex')), 60);
  const startJdn = gregorianToJdn(y, 1, 1);
  const endJdn = gregorianToJdn(y, 12, 31);
  const first = startJdn + mod(target - dayGapjaIndexOfJdn(startJdn), 60);

  const hits: GapjaSearchHit[] = [];
  for (let jdn = first; jdn <= endJdn; jdn += 60) {
    const solar = jdnToGregorian(jdn);
    const lunar = toLunar(solar.year, solar.month, solar.day);
    const { monthBranchIndex } = getYearMonthPillars(solar.year, solar.month, solar.day);
    const weekday = weekdayOfJdn(jdn);
    hits.push({
      solar,
      lunar,
      weekday,
      weekdayKo: WEEKDAY_KO[weekday],
      isSonEomneunNal: isSonEomneun(lunar.day),
      twelveOfficer: officerBase(monthBranchIndex, target % 12),
    });
  }
  return hits;
}

// ============================================================================
// 6–7. Daewoon -> Sewoon -> Monthly drilldown
// ============================================================================

export function buildDrilldownSewoonForDaewoon(saju: SajuResult, daewoonIndex: number): SewoonYear[] {
  const cycles = saju.daewoon ?? [];
  if (cycles.length === 0 || !Number.isFinite(daewoonIndex)) return [];
  const cycle = cycles[clampInt(daewoonIndex, 0, cycles.length - 1)];
  // calculateSewoon spans centerYear-3 .. centerYear+6 (10 years)
  return calculateSewoon({
    centerYear: cycle.startYear + 3,
    birthSolarYear: saju.solarDate.year,
    dayMaster: saju.dayMaster,
    dayBranchIndex: saju.pillars.day.branch.index,
    yongshin: saju.yongshin,
  });
}

export function buildDrilldownMonthsForYear(saju: SajuResult, targetYear: number): MonthlyFortune[] {
  return calculateMonthlyFortune({
    targetYear: clampYear(assertFiniteNumber(targetYear, 'targetYear')),
    dayMaster: saju.dayMaster,
    dayBranchIndex: saju.pillars.day.branch.index,
    yongshin: saju.yongshin,
  });
}

// ============================================================================
// 8. URL share codec (base64url JSON, hardened)
// ============================================================================

const SHARE_VERSION = 1;
const NAME_MAX = 40;
const PLACE_MAX = 60;
const HTML_UNSAFE_RE = /[<>"'`&\\]/g;
const CITY_ID_RE = /^[a-z0-9_-]{1,40}$/;
const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function sanitizeName(raw: unknown): string {
  return typeof raw === 'string' ? sanitizeUserText(raw.replace(HTML_UNSAFE_RE, ''), NAME_MAX) : '';
}

function sanitizeBirthPlace(raw: unknown): string {
  return typeof raw === 'string' ? sanitizeUserText(raw.replace(HTML_UNSAFE_RE, ''), PLACE_MAX) : '';
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += B64URL[(n >> 18) & 63] + B64URL[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += B64URL[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += B64URL[n & 63];
  }
  return out;
}

function base64UrlToBytes(token: string): Uint8Array | null {
  if (token.length % 4 === 1) return null;
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of token) {
    const v = B64URL.indexOf(ch);
    if (v < 0) return null;
    buffer = (buffer << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
    buffer &= (1 << bits) - 1;
  }
  return Uint8Array.from(out);
}

interface SharePayload {
  v: number;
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
  ci: string;
  bp?: string;
  lo?: number;
  uo?: number;
  ts: 0 | 1;
  eot?: 1;
  j: 'y' | 'j';
}

function isIntInRange(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}

function validateBirthFields(p: {
  calendarType: 'solar' | 'lunar';
  isLeapMonth: boolean;
  year: unknown;
  month: unknown;
  day: unknown;
  hour: unknown;
  minute: unknown;
}): boolean {
  if (!isIntInRange(p.year, MANSERYEOK_MIN_YEAR, MANSERYEOK_MAX_YEAR)) return false;
  if (!isIntInRange(p.month, 1, 12)) return false;
  const maxDay =
    p.calendarType === 'solar'
      ? daysInSolarMonth(p.year, p.month)
      : getLunarMonthDays(p.year, p.month, p.isLeapMonth);
  if (!isIntInRange(p.day, 1, maxDay)) return false;
  if (!isIntInRange(p.hour, 0, 23)) return false;
  if (!isIntInRange(p.minute, 0, 59)) return false;
  if (p.calendarType === 'lunar' && p.isLeapMonth && getLeapMonthOfYear(p.year) !== p.month) {
    return false;
  }
  return true;
}

export function encodeManseryeokShare(input: BirthInput): string {
  const calendarType = input.calendarType === 'lunar' ? 'lunar' : 'solar';
  const isLeapMonth = calendarType === 'lunar' && Boolean(input.isLeapMonth);
  if (
    !validateBirthFields({
      calendarType,
      isLeapMonth,
      year: input.year,
      month: input.month,
      day: input.day,
      hour: input.hour,
      minute: input.minute,
    })
  ) {
    throw new RangeError('Invalid birth input for share encoding');
  }

  const payload: SharePayload = {
    v: SHARE_VERSION,
    n: sanitizeName(input.name),
    g: input.gender === 'female' ? 'f' : 'm',
    c: calendarType === 'lunar' ? 'l' : 's',
    y: input.year,
    mo: input.month,
    d: input.day,
    h: input.hour,
    mi: input.minute,
    ci: CITY_ID_RE.test(input.cityId ?? '') ? input.cityId : 'seoul',
    ts: input.useTrueSolarTime ? 1 : 0,
    j: input.jasiMode === 'jojasi' ? 'j' : 'y',
  };
  if (isLeapMonth) payload.lp = 1;
  if (input.unknownTime) payload.u = 1;
  if (input.useEquationOfTime) payload.eot = 1;
  const place = sanitizeBirthPlace(input.birthPlace);
  if (place) payload.bp = place;
  if (typeof input.birthLongitude === 'number' && Number.isFinite(input.birthLongitude) && Math.abs(input.birthLongitude) <= 180) {
    payload.lo = Math.round(input.birthLongitude * 10000) / 10000;
  }
  if (isIntInRange(input.birthUtcOffsetMinutes, -720, 840)) {
    payload.uo = input.birthUtcOffsetMinutes;
  }

  const encode = (p: SharePayload) => bytesToBase64Url(new TextEncoder().encode(JSON.stringify(p)));
  let token = encode(payload);
  if (token.length > MANSERYEOK_SHARE_MAX_LENGTH) {
    delete payload.bp;
    token = encode(payload);
  }
  if (token.length > MANSERYEOK_SHARE_MAX_LENGTH) {
    payload.n = payload.n.slice(0, 10);
    token = encode(payload);
  }
  return token;
}

export function decodeManseryeokShare(token: string): BirthInput | null {
  if (!isSafeShareToken(token, MANSERYEOK_SHARE_MAX_LENGTH)) return null;
  const bytes = base64UrlToBytes(token);
  if (!bytes || bytes.length === 0) return null;

  let json: string;
  try {
    json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }

  const raw = safeJsonParse<Record<string, unknown>>(json);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.v !== SHARE_VERSION) return null;
  if (raw.g !== 'm' && raw.g !== 'f') return null;
  if (raw.c !== 's' && raw.c !== 'l') return null;
  if (raw.j !== 'y' && raw.j !== 'j') return null;
  if (raw.ts !== 0 && raw.ts !== 1) return null;
  if (raw.lp !== undefined && raw.lp !== 1) return null;
  if (raw.u !== undefined && raw.u !== 1) return null;
  if (raw.eot !== undefined && raw.eot !== 1) return null;
  if (typeof raw.n !== 'string' || raw.n.length > NAME_MAX * 2) return null;
  if (typeof raw.ci !== 'string' || !CITY_ID_RE.test(raw.ci)) return null;
  if (raw.bp !== undefined && (typeof raw.bp !== 'string' || raw.bp.length > PLACE_MAX * 2)) return null;
  if (raw.lo !== undefined && !(typeof raw.lo === 'number' && Number.isFinite(raw.lo) && Math.abs(raw.lo) <= 180)) return null;
  if (raw.uo !== undefined && !isIntInRange(raw.uo, -720, 840)) return null;

  const calendarType = raw.c === 'l' ? 'lunar' : 'solar';
  const isLeapMonth = calendarType === 'lunar' && raw.lp === 1;
  if (
    !validateBirthFields({
      calendarType,
      isLeapMonth,
      year: raw.y,
      month: raw.mo,
      day: raw.d,
      hour: raw.h,
      minute: raw.mi,
    })
  ) {
    return null;
  }

  const result: BirthInput = {
    name: sanitizeName(raw.n),
    gender: raw.g === 'f' ? 'female' : 'male',
    calendarType,
    isLeapMonth,
    year: raw.y as number,
    month: raw.mo as number,
    day: raw.d as number,
    hour: raw.h as number,
    minute: raw.mi as number,
    unknownTime: raw.u === 1,
    cityId: raw.ci,
    useTrueSolarTime: raw.ts === 1,
    useEquationOfTime: raw.eot === 1,
    jasiMode: raw.j === 'j' ? 'jojasi' : 'yajasi',
  };
  const place = sanitizeBirthPlace(raw.bp);
  if (place) result.birthPlace = place;
  if (typeof raw.lo === 'number') result.birthLongitude = raw.lo;
  if (typeof raw.uo === 'number') result.birthUtcOffsetMinutes = raw.uo;
  return result;
}
