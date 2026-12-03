import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  MapPin,
  Search,
  Share2,
  Sparkles,
  Sun,
  UserRound,
} from 'lucide-react';
import type { AppMode } from '../AppHeader';
import {
  getElementBorder,
  getElementColor,
  getElementTint,
} from '../elementUtils';
import { formatLongitudeKo } from '../../engine/birthPlace';
import { ELEMENT_META, SIXTY_GAPJA } from '../../engine/constants';
import { getLeapMonthOfYear, getLunarMonthDays } from '../../engine/lunarTable';
import {
  MANSERYEOK_MAX_YEAR,
  MANSERYEOK_MIN_YEAR,
  buildDrilldownMonthsForYear,
  buildDrilldownSewoonForDaewoon,
  buildManseryeokMonth,
  convertCalendarDate,
  encodeManseryeokShare,
  getManseryeokDayDetail,
  getYearSolarTerms,
  searchDaysByGapja,
  type OfficerQuality,
  type TaekilPurpose,
  type TaekilSuitability,
  type UserRelationTag,
} from '../../engine/manseryeokCalendar';
import { computeSajuDeepAnalysis } from '../../engine/sajuDeepAnalysis';
import type {
  BirthInput,
  CalendarType,
  Gender,
  JasiMode,
  PillarKey,
  SajuResult,
} from '../../types/saju';

export interface ManseryeokViewProps {
  activeProfile: BirthInput;
  sajuResult: SajuResult;
  pillarOrder: 'traditional' | 'modern';
  onTogglePillarOrder: () => void;
  onUpdateProfile: (next: BirthInput) => void;
  onSwitchMode: (mode: AppMode) => void;
}

type ManseryeokSubTab = 'chart' | 'calendar' | 'tools';

const SUB_TABS: ReadonlyArray<{
  id: ManseryeokSubTab;
  label: string;
  shortLabel: string;
}> = [
  { id: 'chart', label: '원국·대운표', shortLabel: '원국·대운' },
  { id: 'calendar', label: '일진·택일 달력', shortLabel: '일진·달력' },
  { id: 'tools', label: '절기·변환·검색', shortLabel: '절기·검색' },
];

const WEEKDAY_HEADERS = ['일', '월', '화', '수', '목', '금', '토'] as const;
const TAEKIL_PURPOSES: readonly TaekilPurpose[] = [
  '이사',
  '계약',
  '혼인',
  '개업',
];

const YEAR_OPTIONS: readonly number[] = Array.from(
  { length: MANSERYEOK_MAX_YEAR - MANSERYEOK_MIN_YEAR + 1 },
  (_, i) => MANSERYEOK_MIN_YEAR + i,
);

const MONTH_OPTIONS: readonly number[] = Array.from(
  { length: 12 },
  (_, i) => i + 1,
);

const PILLAR_HEADER_META: Record<PillarKey, { ko: string; hanja: string }> = {
  year: { ko: '년주', hanja: '年柱' },
  month: { ko: '월주', hanja: '月柱' },
  day: { ko: '일주', hanja: '日柱' },
  hour: { ko: '시주', hanja: '時柱' },
};

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function clampYear(y: number): number {
  const safe = Number.isFinite(y) ? Math.trunc(y) : new Date().getFullYear();
  return Math.max(MANSERYEOK_MIN_YEAR, Math.min(MANSERYEOK_MAX_YEAR, safe));
}

function getDaysInSolarMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function getGapjaIndexOfPillar(stemIdx: number, branchIdx: number): number {
  for (let i = stemIdx; i < 60; i += 10) {
    if (i % 12 === branchIdx) return i;
  }
  return 0;
}

function getOfficerQualityStyle(quality: OfficerQuality): {
  bg: string;
  border: string;
  color: string;
} {
  if (quality === '길') {
    return {
      bg: getElementTint('wood', 15),
      border: getElementBorder('wood', 36),
      color: 'var(--color-wood)',
    };
  }
  if (quality === '흉') {
    return {
      bg: getElementTint('fire', 14),
      border: getElementBorder('fire', 36),
      color: 'var(--color-fire)',
    };
  }
  return {
    bg: 'var(--surface-2)',
    border: 'var(--border-subtle)',
    color: 'var(--text-secondary)',
  };
}

function getSuitabilityStyle(suit: TaekilSuitability): {
  bg: string;
  border: string;
  color: string;
} {
  if (suit === '길') {
    return {
      bg: getElementTint('wood', 15),
      border: getElementBorder('wood', 38),
      color: 'var(--color-wood)',
    };
  }
  if (suit === '주의') {
    return {
      bg: getElementTint('fire', 14),
      border: getElementBorder('fire', 38),
      color: 'var(--color-fire)',
    };
  }
  return {
    bg: 'var(--surface-2)',
    border: 'var(--border-subtle)',
    color: 'var(--text-secondary)',
  };
}

function getUserRelationStyle(tag: UserRelationTag): {
  bg: string;
  color: string;
  border: string;
} {
  if (tag === '귀인') {
    return {
      bg: 'var(--accent-gold-soft)',
      color: 'var(--accent-gold)',
      border: 'color-mix(in srgb, var(--accent-gold) 44%, transparent)',
    };
  }
  if (tag === '합') {
    return {
      bg: getElementTint('wood', 16),
      color: 'var(--color-wood)',
      border: getElementBorder('wood', 38),
    };
  }
  if (tag === '충') {
    return {
      bg: getElementTint('fire', 15),
      color: 'var(--color-fire)',
      border: getElementBorder('fire', 38),
    };
  }
  return {
    bg: 'var(--surface-2)',
    color: 'var(--text-muted)',
    border: 'var(--border-subtle)',
  };
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function ManseryeokView({
  activeProfile,
  sajuResult,
  pillarOrder,
  onTogglePillarOrder,
  onUpdateProfile,
  onSwitchMode,
}: ManseryeokViewProps) {
  const today = useMemo(() => {
    const now = new Date();
    return {
      year: clampYear(now.getFullYear()),
      month: now.getMonth() + 1,
      day: now.getDate(),
    };
  }, []);

  const [subTab, setSubTab] = useState<ManseryeokSubTab>('chart');
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Inline profile editor draft states
  const [draftName, setDraftName] = useState<string>(activeProfile.name || '');
  const [draftGender, setDraftGender] = useState<Gender>(activeProfile.gender);
  const [draftCalendar, setDraftCalendar] = useState<CalendarType>(
    activeProfile.calendarType,
  );
  const [draftLeap, setDraftLeap] = useState<boolean>(
    Boolean(activeProfile.isLeapMonth),
  );
  const [draftYear, setDraftYear] = useState<number>(activeProfile.year);
  const [draftMonth, setDraftMonth] = useState<number>(activeProfile.month);
  const [draftDay, setDraftDay] = useState<number>(activeProfile.day);
  const [draftHour, setDraftHour] = useState<number>(activeProfile.hour);
  const [draftMinute, setDraftMinute] = useState<number>(activeProfile.minute);
  const [draftUnknownTime, setDraftUnknownTime] = useState<boolean>(
    Boolean(activeProfile.unknownTime),
  );
  const [draftBirthPlace, setDraftBirthPlace] = useState<string>(
    activeProfile.birthPlace || sajuResult.birthPlace.label || '서울',
  );
  const [draftUseTst, setDraftUseTst] = useState<boolean>(
    Boolean(activeProfile.useTrueSolarTime),
  );
  const [draftJasiMode, setDraftJasiMode] = useState<JasiMode>(
    activeProfile.jasiMode,
  );

  useEffect(() => {
    setDraftName(activeProfile.name || '');
    setDraftGender(activeProfile.gender);
    setDraftCalendar(activeProfile.calendarType);
    setDraftLeap(Boolean(activeProfile.isLeapMonth));
    setDraftYear(activeProfile.year);
    setDraftMonth(activeProfile.month);
    setDraftDay(activeProfile.day);
    setDraftHour(activeProfile.hour);
    setDraftMinute(activeProfile.minute);
    setDraftUnknownTime(Boolean(activeProfile.unknownTime));
    setDraftBirthPlace(
      activeProfile.birthPlace || sajuResult.birthPlace.label || '서울',
    );
    setDraftUseTst(Boolean(activeProfile.useTrueSolarTime));
    setDraftJasiMode(activeProfile.jasiMode);
  }, [activeProfile, sajuResult.birthPlace.label]);

  const draftLeapMonthOfYear = useMemo(() => {
    const safeY = clampYear(draftYear || 1995);
    return getLeapMonthOfYear(safeY);
  }, [draftYear]);

  const draftMaxDay = useMemo(() => {
    const safeY = clampYear(draftYear || 1995);
    const safeM = Math.max(1, Math.min(12, Math.trunc(draftMonth || 1)));
    if (draftCalendar === 'lunar') {
      const leap = draftLeap && draftLeapMonthOfYear === safeM;
      return getLunarMonthDays(safeY, safeM, leap);
    }
    return getDaysInSolarMonth(safeY, safeM);
  }, [draftCalendar, draftYear, draftMonth, draftLeap, draftLeapMonthOfYear]);

  // Deep analysis (Nayeum, Gongmang, Johu, Shensha)
  const deepAnalysis = useMemo(
    () => computeSajuDeepAnalysis(sajuResult),
    [sajuResult],
  );

  // Default Daewoon index covering current Korean age
  const defaultDaewoonIdx = useMemo(() => {
    const currentKoreanAge = today.year - sajuResult.solarDate.year + 1;
    const found = sajuResult.daewoon.findIndex(
      (c) => currentKoreanAge >= c.startAge && currentKoreanAge <= c.endAge,
    );
    return found >= 0 ? found : 0;
  }, [sajuResult, today.year]);

  const [selectedDaewoonIdx, setSelectedDaewoonIdx] =
    useState<number>(defaultDaewoonIdx);

  useEffect(() => {
    setSelectedDaewoonIdx(defaultDaewoonIdx);
  }, [defaultDaewoonIdx]);

  const sewoonList = useMemo(
    () => buildDrilldownSewoonForDaewoon(sajuResult, selectedDaewoonIdx),
    [sajuResult, selectedDaewoonIdx],
  );

  const [selectedSewoonYear, setSelectedSewoonYear] = useState<number>(() => {
    const hasCurrent = sewoonList.some((s) => s.year === today.year);
    return hasCurrent ? today.year : (sewoonList[0]?.year ?? today.year);
  });

  useEffect(() => {
    if (sewoonList.length === 0) return;
    const hasCurrent = sewoonList.some((s) => s.year === today.year);
    setSelectedSewoonYear(hasCurrent ? today.year : sewoonList[0].year);
  }, [sewoonList, today.year]);

  const drilldownMonths = useMemo(
    () => buildDrilldownMonthsForYear(sajuResult, selectedSewoonYear),
    [sajuResult, selectedSewoonYear],
  );

  // Sub-tab 2: Calendar state
  const [calYear, setCalYear] = useState<number>(today.year);
  const [calMonth, setCalMonth] = useState<number>(today.month);
  const [selDate, setSelDate] = useState<{
    year: number;
    month: number;
    day: number;
  }>({
    year: today.year,
    month: today.month,
    day: today.day,
  });

  const calendarMonth = useMemo(
    () => buildManseryeokMonth(calYear, calMonth, sajuResult),
    [calYear, calMonth, sajuResult],
  );

  const selectedDayDetail = useMemo(
    () =>
      getManseryeokDayDetail(
        selDate.year,
        selDate.month,
        selDate.day,
        sajuResult,
      ),
    [selDate.year, selDate.month, selDate.day, sajuResult],
  );

  // Sub-tab 3: Tools state
  const [convDirection, setConvDirection] = useState<
    'solar-to-lunar' | 'lunar-to-solar'
  >('solar-to-lunar');
  const [convYear, setConvYear] = useState<number>(today.year);
  const [convMonth, setConvMonth] = useState<number>(today.month);
  const [convDay, setConvDay] = useState<number>(today.day);
  const [convLeap, setConvLeap] = useState<boolean>(false);

  const convLeapMonthOfYear = useMemo(
    () => getLeapMonthOfYear(clampYear(convYear || today.year)),
    [convYear, today.year],
  );

  const convResult = useMemo(() => {
    const safeY = clampYear(convYear || today.year);
    const safeM = Math.max(1, Math.min(12, Math.trunc(convMonth || 1)));
    const safeD = Math.max(1, Math.min(31, Math.trunc(convDay || 1)));
    return convertCalendarDate({
      direction: convDirection,
      year: safeY,
      month: safeM,
      day: safeD,
      isLeapMonth: convDirection === 'lunar-to-solar' ? convLeap : false,
    });
  }, [convDirection, convYear, convMonth, convDay, convLeap, today.year]);

  const natalDayGapjaIndex = useMemo(
    () =>
      getGapjaIndexOfPillar(
        sajuResult.pillars.day.stem.index,
        sajuResult.pillars.day.branch.index,
      ),
    [sajuResult.pillars.day.branch.index, sajuResult.pillars.day.stem.index],
  );

  const [searchYear, setSearchYear] = useState<number>(today.year);
  const [searchGapjaIdx, setSearchGapjaIdx] = useState<number>(
    natalDayGapjaIndex,
  );

  const gapjaHits = useMemo(
    () => searchDaysByGapja(clampYear(searchYear || today.year), searchGapjaIdx),
    [searchYear, searchGapjaIdx, today.year],
  );

  const [termsYear, setTermsYear] = useState<number>(today.year);
  const yearSolarTerms = useMemo(
    () => getYearSolarTerms(clampYear(termsYear || today.year)),
    [termsYear, today.year],
  );

  const jumpToCalendarDate = (year: number, month: number, day: number) => {
    const y = clampYear(year);
    const m = Math.max(1, Math.min(12, Math.trunc(month)));
    const maxD = getDaysInSolarMonth(y, m);
    const d = Math.max(1, Math.min(maxD, Math.trunc(day)));
    setCalYear(y);
    setCalMonth(m);
    setSelDate({ year: y, month: m, day: d });
    setSubTab('calendar');
  };

  const handleStepCalendarMonth = (delta: number) => {
    let nextMonth = calMonth + delta;
    let nextYear = calYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    if (nextYear < MANSERYEOK_MIN_YEAR || nextYear > MANSERYEOK_MAX_YEAR) {
      return;
    }
    setCalYear(nextYear);
    setCalMonth(nextMonth);
  };

  const handleApplyProfileEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const clampedY = clampYear(draftYear || 1995);
    const clampedM = Math.max(1, Math.min(12, Math.trunc(draftMonth || 1)));
    const validLeap =
      draftCalendar === 'lunar' &&
      draftLeap &&
      getLeapMonthOfYear(clampedY) === clampedM;
    const maxD =
      draftCalendar === 'lunar'
        ? getLunarMonthDays(clampedY, clampedM, validLeap)
        : getDaysInSolarMonth(clampedY, clampedM);
    const clampedD = Math.max(1, Math.min(maxD, Math.trunc(draftDay || 1)));
    const trimmedPlace = draftBirthPlace.trim().slice(0, 60);
    const placeChanged =
      trimmedPlace !== (activeProfile.birthPlace || sajuResult.birthPlace.label);

    const nextProfile: BirthInput = {
      ...activeProfile,
      name: draftName.trim().slice(0, 24) || '무명',
      gender: draftGender,
      calendarType: draftCalendar,
      isLeapMonth: validLeap,
      year: clampedY,
      month: clampedM,
      day: clampedD,
      hour: draftUnknownTime
        ? 12
        : Math.max(0, Math.min(23, Math.trunc(draftHour || 0))),
      minute: draftUnknownTime
        ? 0
        : Math.max(0, Math.min(59, Math.trunc(draftMinute || 0))),
      unknownTime: draftUnknownTime,
      birthPlace: trimmedPlace || undefined,
      birthLongitude: placeChanged ? undefined : activeProfile.birthLongitude,
      birthUtcOffsetMinutes: placeChanged
        ? undefined
        : activeProfile.birthUtcOffsetMinutes,
      useTrueSolarTime: draftUseTst,
      jasiMode: draftJasiMode,
    };
    onUpdateProfile(nextProfile);
    setEditorOpen(false);
  };

  const handleCopyShareLink = async () => {
    try {
      const token = encodeManseryeokShare(activeProfile);
      const baseUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}${window.location.pathname}`
          : 'https://cheongmyeong-saju.vercel.app/';
      const url = `${baseUrl}?m=manseryeok&ms=${token}`;
      const ok = await copyTextToClipboard(url);
      if (ok) {
        setCopiedLink(true);
        setCopyFeedback('정통 만세력 명식 링크가 복사되었습니다');
      } else {
        setCopyFeedback('브라우저 보안 설정으로 복사가 차단되었습니다');
      }
    } catch {
      setCopyFeedback('공유 링크를 생성할 수 없는 명식 범위입니다');
    }
    window.setTimeout(() => {
      setCopiedLink(false);
      setCopyFeedback(null);
    }, 2200);
  };

  const orderedPillarKeys: PillarKey[] =
    pillarOrder === 'traditional'
      ? ['hour', 'day', 'month', 'year']
      : ['year', 'month', 'day', 'hour'];

  const gongmangSet = useMemo(
    () => new Set<PillarKey>(deepAnalysis.gongmang.affectedPillars),
    [deepAnalysis.gongmang.affectedPillars],
  );

  const uniqueShensha = useMemo(() => {
    const seen = new Set<string>();
    return sajuResult.shensha.filter((s) => {
      const key = `${s.name}-${s.pillar}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [sajuResult.shensha]);

  const tstOffsetLabel = activeProfile.unknownTime
    ? '시간 미상'
    : activeProfile.useTrueSolarTime
      ? `${sajuResult.adjustedTimeStr} (${sajuResult.trueSolarTimeOffsetMin >= 0 ? '+' : ''}${sajuResult.trueSolarTimeOffsetMin}분)`
      : `${sajuResult.adjustedTimeStr} (표준시)`;

  const selectedDaewoon =
    sajuResult.daewoon[selectedDaewoonIdx] ?? sajuResult.daewoon[0];

  const primaryYongMeta = ELEMENT_META[sajuResult.yongshin.primary];
  const secondaryYongMeta = ELEMENT_META[sajuResult.yongshin.secondary];
  const avoidYongMeta = ELEMENT_META[sajuResult.yongshin.avoidElement];
  const johuSuppMeta = ELEMENT_META[deepAnalysis.johu.supplementElement];

  return (
    <section
      aria-label="정통 만세력 원국·대운·일진 달력"
      className="mx-auto w-full max-w-5xl min-w-0 space-y-5 overflow-x-clip px-3 py-4 sm:px-5 sm:py-6"
    >
      {/* Floating Copy Toast */}
      <AnimatePresence>
        {copyFeedback && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            role="status"
            className="fixed bottom-24 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold shadow-2xl md:bottom-8"
            style={{
              backgroundColor: 'var(--accent-gold)',
              color: 'var(--accent-gold-ink, var(--bg-canvas))',
            }}
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{copyFeedback}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          1. Top Compact Profile & Action Bar
         ===================================================================== */}
      <header
        className="min-w-0 p-4 sm:p-5"
        style={{
          backgroundColor: 'var(--surface-glass)',
          backdropFilter: 'blur(var(--glass-blur, 18px))',
          WebkitBackdropFilter: 'blur(var(--glass-blur, 18px))',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  border:
                    '1px solid color-mix(in srgb, var(--accent-gold) 36%, transparent)',
                  color: 'var(--accent-gold)',
                }}
              >
                <CalendarDays className="h-3 w-3 shrink-0" />
                정통 만세력 · 萬歲曆
              </span>
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                절기 {sajuResult.solarTermName}
              </span>
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                {activeProfile.jasiMode === 'jojasi' ? '조자시' : '야자시'}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-2">
              <h1
                className="font-serif-kr text-xl font-bold tracking-tight sm:text-2xl"
                style={{ color: 'var(--text-primary)' }}
              >
                {activeProfile.name || '무명'}
              </h1>
              <span
                className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  color: 'var(--text-secondary)',
                }}
              >
                {activeProfile.gender === 'female' ? '여명(坤)' : '남명(乾)'}
              </span>
              <span
                className="font-serif-kr text-xs font-bold"
                style={{ color: getElementColor(sajuResult.dayMaster.element) }}
              >
                {sajuResult.pillars.day.stem.hangul}
                {sajuResult.pillars.day.branch.hangul}일주 (
                {sajuResult.pillars.day.stem.hanja}
                {sajuResult.pillars.day.branch.hanja})
              </span>
            </div>

            <div
              className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Sun
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: 'var(--accent-gold)' }}
                />
                양력 {sajuResult.solarDate.year}.
                {pad2(sajuResult.solarDate.month)}.
                {pad2(sajuResult.solarDate.day)}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                음력 {sajuResult.lunarDate.year}.
                {pad2(sajuResult.lunarDate.month)}.
                {pad2(sajuResult.lunarDate.day)}
                {sajuResult.lunarDate.isLeapMonth && (
                  <span
                    className="rounded px-1 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    윤달
                  </span>
                )}
              </span>
              <span
                className="inline-flex items-center gap-1 tabular-nums"
                style={{ color: 'var(--text-muted)' }}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                {tstOffsetLabel}
              </span>
              <span
                className="inline-flex items-center gap-1"
                style={{ color: 'var(--text-muted)' }}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {sajuResult.birthPlace.label} ·{' '}
                {formatLongitudeKo(sajuResult.birthPlace.longitude)}
              </span>
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditorOpen((prev) => !prev)}
              aria-expanded={editorOpen}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: editorOpen
                  ? 'var(--accent-gold-soft)'
                  : 'var(--surface-1)',
                border: editorOpen
                  ? '1px solid color-mix(in srgb, var(--accent-gold) 44%, transparent)'
                  : '1px solid var(--border-subtle)',
                color: editorOpen
                  ? 'var(--accent-gold)'
                  : 'var(--text-primary)',
              }}
            >
              <UserRound className="h-3.5 w-3.5 shrink-0" />
              <span>{editorOpen ? '편집 닫기' : '명식 수정'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  editorOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--accent-gold)',
                color: 'var(--accent-gold-ink, var(--bg-canvas))',
              }}
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Share2 className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>링크 복사</span>
            </button>
          </div>
        </div>

        {/* Expandable Inline Profile Editor */}
        <AnimatePresence initial={false}>
          {editorOpen && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              onSubmit={handleApplyProfileEdit}
              className="overflow-hidden"
            >
              <div
                className="mt-4 space-y-3 rounded-2xl p-3.5 sm:p-4"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block space-y-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      이름
                    </span>
                    <input
                      type="text"
                      value={draftName}
                      maxLength={24}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="이름 입력"
                      className="min-h-[38px] w-full rounded-xl px-3 text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <div className="space-y-1">
                    <span
                      className="block text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      성별
                    </span>
                    <div
                      className="grid grid-cols-2 gap-1 rounded-xl p-1"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {(['male', 'female'] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setDraftGender(g)}
                          className="min-h-[30px] rounded-lg text-xs font-bold transition-colors"
                          style={{
                            backgroundColor:
                              draftGender === g
                                ? 'var(--accent-gold)'
                                : 'transparent',
                            color:
                              draftGender === g
                                ? 'var(--accent-gold-ink, var(--bg-canvas))'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {g === 'male' ? '남성' : '여성'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span
                      className="block text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      양력 · 음력
                    </span>
                    <div
                      className="grid grid-cols-2 gap-1 rounded-xl p-1"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {(['solar', 'lunar'] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDraftCalendar(c)}
                          className="min-h-[30px] rounded-lg text-xs font-bold transition-colors"
                          style={{
                            backgroundColor:
                              draftCalendar === c
                                ? 'var(--accent-gold)'
                                : 'transparent',
                            color:
                              draftCalendar === c
                                ? 'var(--accent-gold-ink, var(--bg-canvas))'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {c === 'solar' ? '양력' : '음력'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  <label className="block space-y-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      연도
                    </span>
                    <input
                      type="number"
                      min={MANSERYEOK_MIN_YEAR}
                      max={MANSERYEOK_MAX_YEAR}
                      value={draftYear}
                      onChange={(e) => setDraftYear(Number(e.target.value))}
                      className="min-h-[38px] w-full rounded-xl px-2.5 text-sm tabular-nums outline-none"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      월
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={draftMonth}
                      onChange={(e) => setDraftMonth(Number(e.target.value))}
                      className="min-h-[38px] w-full rounded-xl px-2.5 text-sm tabular-nums outline-none"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      일
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={draftMaxDay}
                      value={draftDay}
                      onChange={(e) => setDraftDay(Number(e.target.value))}
                      className="min-h-[38px] w-full rounded-xl px-2.5 text-sm tabular-nums outline-none"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      시 (0–23)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      disabled={draftUnknownTime}
                      value={draftHour}
                      onChange={(e) => setDraftHour(Number(e.target.value))}
                      className="min-h-[38px] w-full rounded-xl px-2.5 text-sm tabular-nums outline-none disabled:opacity-45"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      분 (0–59)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      disabled={draftUnknownTime}
                      value={draftMinute}
                      onChange={(e) => setDraftMinute(Number(e.target.value))}
                      className="min-h-[38px] w-full rounded-xl px-2.5 text-sm tabular-nums outline-none disabled:opacity-45"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => setDraftUnknownTime((v) => !v)}
                      aria-pressed={draftUnknownTime}
                      className="min-h-[38px] w-full rounded-xl px-2 text-xs font-semibold transition-colors"
                      style={{
                        backgroundColor: draftUnknownTime
                          ? 'var(--accent-gold-soft)'
                          : 'var(--surface-1)',
                        border: draftUnknownTime
                          ? '1px solid color-mix(in srgb, var(--accent-gold) 45%, transparent)'
                          : '1px solid var(--border-subtle)',
                        color: draftUnknownTime
                          ? 'var(--accent-gold)'
                          : 'var(--text-secondary)',
                      }}
                    >
                      시간 미상
                    </button>
                  </div>
                </div>

                {/* Birth place, True Solar Time, Jasi Mode */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block space-y-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      출생 지역 (자유 입력)
                    </span>
                    <input
                      type="text"
                      value={draftBirthPlace}
                      maxLength={60}
                      onChange={(e) => setDraftBirthPlace(e.target.value)}
                      placeholder="예: 서울, 부산 해운대, 도쿄, 뉴욕"
                      className="min-h-[38px] w-full rounded-xl px-3 text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <div className="space-y-1">
                    <span
                      className="block text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      진태양시 보정 (경도차)
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraftUseTst((v) => !v)}
                      aria-pressed={draftUseTst}
                      className="min-h-[38px] w-full rounded-xl px-3 text-xs font-semibold transition-colors"
                      style={{
                        backgroundColor: draftUseTst
                          ? 'var(--accent-gold-soft)'
                          : 'var(--surface-1)',
                        border: draftUseTst
                          ? '1px solid color-mix(in srgb, var(--accent-gold) 44%, transparent)'
                          : '1px solid var(--border-subtle)',
                        color: draftUseTst
                          ? 'var(--accent-gold)'
                          : 'var(--text-secondary)',
                      }}
                    >
                      {draftUseTst ? '진태양시 적용 중 (권장)' : '표준시 그대로 적용'}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <span
                      className="block text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      자시(23시) 일주 적용
                    </span>
                    <div
                      className="grid grid-cols-2 gap-1 rounded-xl p-1"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {(
                        [
                          { id: 'yajasi', label: '야자시' },
                          { id: 'jojasi', label: '조자시' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDraftJasiMode(opt.id)}
                          className="min-h-[30px] rounded-lg text-xs font-bold transition-colors"
                          style={{
                            backgroundColor:
                              draftJasiMode === opt.id
                                ? 'var(--accent-gold)'
                                : 'transparent',
                            color:
                              draftJasiMode === opt.id
                                ? 'var(--accent-gold-ink, var(--bg-canvas))'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {draftCalendar === 'lunar' ? (
                    <label
                      className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <input
                        type="checkbox"
                        checked={draftLeap}
                        onChange={(e) => setDraftLeap(e.target.checked)}
                        className="h-4 w-4 accent-amber-500"
                      />
                      <span>
                        윤달 여부
                        {draftLeapMonthOfYear > 0
                          ? ` (${draftYear}년 윤${draftLeapMonthOfYear}월 존재)`
                          : ` (${draftYear}년 윤달 없음)`}
                      </span>
                    </label>
                  ) : (
                    <span
                      className="text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      수정 내용은 정통사주·토정비결 프로필과 즉시 동기화됩니다
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="min-h-[36px] rounded-xl px-3.5 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      취소
                    </button>
                    <button
                      type="submit"
                      className="min-h-[36px] rounded-xl px-4 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--accent-gold)',
                        color: 'var(--accent-gold-ink, var(--bg-canvas))',
                      }}
                    >
                      명식 적용
                    </button>
                  </div>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* 3 Internal Segmented Sub-tabs */}
        <nav
          aria-label="만세력 세부 보기"
          className="mt-4 grid grid-cols-3 gap-1 rounded-2xl p-1"
          style={{
            backgroundColor: 'var(--surface-1)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {SUB_TABS.map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                aria-pressed={active}
                className="relative flex min-h-[38px] min-w-0 items-center justify-center rounded-xl px-2 py-1.5 text-xs font-bold transition-colors sm:text-sm"
                style={{
                  backgroundColor: active
                    ? 'var(--accent-gold)'
                    : 'transparent',
                  color: active
                    ? 'var(--accent-gold-ink, var(--bg-canvas))'
                    : 'var(--text-secondary)',
                }}
              >
                <span className="truncate sm:hidden">{tab.shortLabel}</span>
                <span className="hidden truncate sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* =====================================================================
          SUB-TAB 1: 원국·대운표 (Master Chart & Cascading Luck Drilldown)
         ===================================================================== */}
      {subTab === 'chart' && (
        <div className="min-w-0 space-y-5">
          {/* 4-Pillar Expert Table */}
          <section
            aria-label="사주 원국 4주8자 정밀 만세력표"
            className="apple-card min-w-0 overflow-hidden p-3.5 sm:p-5"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2
                  className="font-serif-kr text-base font-bold sm:text-lg"
                  style={{ color: 'var(--text-primary)' }}
                >
                  원국 사주팔자표 (原局 四柱八字)
                </h2>
                <p
                  className="text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  천간·지지·십신·지장간·12운성·납음오행·공망
                </p>
              </div>

              <button
                type="button"
                onClick={onTogglePillarOrder}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <ArrowLeftRight
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: 'var(--accent-gold)' }}
                />
                <span>
                  {pillarOrder === 'traditional'
                    ? '시·일·월·년 ↔ 년·월·일·시'
                    : '년·월·일·시 ↔ 시·일·월·년'}
                </span>
              </button>
            </div>

            {/* Responsive 5-col grid: Row label + 4 Pillars (zero overflow at 390px) */}
            <div
              className="overflow-hidden rounded-2xl border"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--surface-1)',
              }}
            >
              {/* Row 0: Pillar Headers */}
              <div
                className="grid grid-cols-[54px_repeat(4,minmax(0,1fr))] border-b sm:grid-cols-[88px_repeat(4,minmax(0,1fr))]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--surface-2)',
                }}
              >
                <div
                  className="flex items-center justify-center px-1 py-2 text-[10px] font-bold sm:text-xs"
                  style={{ color: 'var(--text-muted)' }}
                >
                  구분
                </div>
                {orderedPillarKeys.map((key) => {
                  const isDay = key === 'day';
                  const isGongmang = gongmangSet.has(key);
                  return (
                    <div
                      key={key}
                      className="flex min-w-0 flex-col items-center justify-center border-l px-1 py-2 text-center"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: isDay
                          ? 'var(--accent-gold-soft)'
                          : 'transparent',
                      }}
                    >
                      <span
                        className="text-xs font-bold sm:text-sm"
                        style={{
                          color: isDay
                            ? 'var(--accent-gold)'
                            : 'var(--text-primary)',
                        }}
                      >
                        {PILLAR_HEADER_META[key].ko}
                      </span>
                      <div className="flex flex-wrap items-center justify-center gap-1">
                        <span
                          className="text-[10px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {PILLAR_HEADER_META[key].hanja}
                        </span>
                        {isGongmang && (
                          <span
                            className="rounded px-1 text-[9px] font-bold"
                            style={{
                              backgroundColor: 'var(--accent-gold-soft)',
                              color: 'var(--accent-gold)',
                            }}
                          >
                            공망
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Row 1: 천간 십신 */}
              <div
                className="grid grid-cols-[54px_repeat(4,minmax(0,1fr))] border-b sm:grid-cols-[88px_repeat(4,minmax(0,1fr))]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="flex items-center justify-center px-1 py-2 text-center text-[10px] font-semibold sm:text-xs"
                  style={{
                    color: 'var(--text-muted)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  천간십신
                </div>
                {orderedPillarKeys.map((key) => {
                  const p = sajuResult.pillars[key];
                  const isDay = key === 'day';
                  return (
                    <div
                      key={key}
                      className="flex min-w-0 items-center justify-center border-l px-1 py-2 text-center text-[11px] font-bold sm:text-xs"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: isDay
                          ? 'var(--accent-gold)'
                          : p.isUnknown
                            ? 'var(--text-muted)'
                            : 'var(--text-primary)',
                      }}
                    >
                      {p.isUnknown ? '—' : isDay ? '일간(본원)' : p.stemTenGod}
                    </div>
                  );
                })}
              </div>

              {/* Row 2: 천간 */}
              <div
                className="grid grid-cols-[54px_repeat(4,minmax(0,1fr))] border-b sm:grid-cols-[88px_repeat(4,minmax(0,1fr))]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="flex items-center justify-center px-1 py-3 text-center text-[10px] font-semibold sm:text-xs"
                  style={{
                    color: 'var(--text-muted)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  천간
                </div>
                {orderedPillarKeys.map((key) => {
                  const p = sajuResult.pillars[key];
                  if (p.isUnknown) {
                    return (
                      <div
                        key={key}
                        className="flex min-w-0 flex-col items-center justify-center border-l px-1 py-3 text-center"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span className="font-serif-kr text-lg font-bold sm:text-2xl">
                          ?
                        </span>
                        <span className="text-[10px]">미상</span>
                      </div>
                    );
                  }
                  const elColor = getElementColor(p.stem.element);
                  const elMeta = ELEMENT_META[p.stem.element];
                  return (
                    <div
                      key={key}
                      className="flex min-w-0 flex-col items-center justify-center border-l px-1 py-2.5 text-center"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: getElementTint(p.stem.element, 10),
                      }}
                    >
                      <span
                        className="font-serif-kr text-2xl leading-none font-bold sm:text-3xl"
                        style={{ color: elColor }}
                      >
                        {p.stem.hanja}
                      </span>
                      <span
                        className="mt-1 text-[11px] font-bold sm:text-xs"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {p.stem.hangul}
                        <span
                          className="ml-0.5 text-[10px] font-medium"
                          style={{ color: elColor }}
                        >
                          {p.stem.polarity === 'yang' ? '+' : '-'}
                          {elMeta.labelKo}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Row 3: 지지 */}
              <div
                className="grid grid-cols-[54px_repeat(4,minmax(0,1fr))] border-b sm:grid-cols-[88px_repeat(4,minmax(0,1fr))]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="flex items-center justify-center px-1 py-3 text-center text-[10px] font-semibold sm:text-xs"
                  style={{
                    color: 'var(--text-muted)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  지지
                </div>
                {orderedPillarKeys.map((key) => {
                  const p = sajuResult.pillars[key];
                  if (p.isUnknown) {
                    return (
                      <div
                        key={key}
                        className="flex min-w-0 flex-col items-center justify-center border-l px-1 py-3 text-center"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span className="font-serif-kr text-lg font-bold sm:text-2xl">
                          ?
                        </span>
                        <span className="text-[10px]">미상</span>
                      </div>
                    );
                  }
                  const elColor = getElementColor(p.branch.element);
                  const elMeta = ELEMENT_META[p.branch.element];
                  return (
                    <div
                      key={key}
                      className="flex min-w-0 flex-col items-center justify-center border-l px-1 py-2.5 text-center"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: getElementTint(p.branch.element, 10),
                      }}
                    >
                      <span
                        className="font-serif-kr text-2xl leading-none font-bold sm:text-3xl"
                        style={{ color: elColor }}
                      >
                        {p.branch.hanja}
                      </span>
                      <span
                        className="mt-1 text-[11px] font-bold sm:text-xs"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {p.branch.hangul}
                        <span
                          className="ml-0.5 text-[10px] font-medium"
                          style={{ color: elColor }}
                        >
                          {p.branch.polarity === 'yang' ? '+' : '-'}
                          {elMeta.labelKo}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Row 4: 지지 십신 */}
              <div
                className="grid grid-cols-[54px_repeat(4,minmax(0,1fr))] border-b sm:grid-cols-[88px_repeat(4,minmax(0,1fr))]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="flex items-center justify-center px-1 py-2 text-center text-[10px] font-semibold sm:text-xs"
                  style={{
                    color: 'var(--text-muted)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  지지십신
                </div>
                {orderedPillarKeys.map((key) => {
                  const p = sajuResult.pillars[key];
                  return (
                    <div
                      key={key}
                      className="flex min-w-0 items-center justify-center border-l px-1 py-2 text-center text-[11px] font-bold sm:text-xs"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: p.isUnknown
                          ? 'var(--text-muted)'
                          : 'var(--text-primary)',
                      }}
                    >
                      {p.isUnknown ? '—' : p.branchTenGod}
                    </div>
                  );
                })}
              </div>

              {/* Row 5: 지장간 (초기·중기·정기 + 십신) */}
              <div
                className="grid grid-cols-[54px_repeat(4,minmax(0,1fr))] border-b sm:grid-cols-[88px_repeat(4,minmax(0,1fr))]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="flex items-center justify-center px-1 py-2 text-center text-[10px] font-semibold sm:text-xs"
                  style={{
                    color: 'var(--text-muted)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  지장간
                </div>
                {orderedPillarKeys.map((key) => {
                  const p = sajuResult.pillars[key];
                  return (
                    <div
                      key={key}
                      className="flex min-w-0 flex-col items-center justify-center gap-1 border-l px-1 py-2 text-center"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      {p.isUnknown || p.hiddenStemTenGods.length === 0 ? (
                        <span
                          className="text-[11px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          —
                        </span>
                      ) : (
                        p.hiddenStemTenGods.map((hs, idx) => (
                          <div
                            key={`${hs.hanja}-${idx}`}
                            className="flex w-full min-w-0 items-center justify-center gap-0.5 text-[10px] sm:gap-1 sm:text-[11px]"
                          >
                            <span
                              className="font-bold"
                              style={{ color: getElementColor(hs.element) }}
                            >
                              {hs.hangul}
                              <span className="hidden sm:inline">
                                ({hs.hanja})
                              </span>
                            </span>
                            <span
                              className="truncate"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {hs.tenGod}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Row 6: 12운성 */}
              <div
                className="grid grid-cols-[54px_repeat(4,minmax(0,1fr))] border-b sm:grid-cols-[88px_repeat(4,minmax(0,1fr))]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="flex items-center justify-center px-1 py-2 text-center text-[10px] font-semibold sm:text-xs"
                  style={{
                    color: 'var(--text-muted)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  12운성
                </div>
                {orderedPillarKeys.map((key) => {
                  const p = sajuResult.pillars[key];
                  return (
                    <div
                      key={key}
                      className="flex min-w-0 items-center justify-center border-l px-1 py-2 text-center text-[11px] font-semibold sm:text-xs"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: p.isUnknown
                          ? 'var(--text-muted)'
                          : 'var(--text-primary)',
                      }}
                    >
                      {p.isUnknown ? '—' : p.twelveStage}
                    </div>
                  );
                })}
              </div>

              {/* Row 7: 납음오행 */}
              <div
                className="grid grid-cols-[54px_repeat(4,minmax(0,1fr))] border-b sm:grid-cols-[88px_repeat(4,minmax(0,1fr))]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="flex items-center justify-center px-1 py-2 text-center text-[10px] font-semibold sm:text-xs"
                  style={{
                    color: 'var(--text-muted)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  납음
                </div>
                {orderedPillarKeys.map((key) => {
                  const nayeum = deepAnalysis.pillarNayeum[key];
                  if (!nayeum) {
                    return (
                      <div
                        key={key}
                        className="flex min-w-0 items-center justify-center border-l px-1 py-2 text-center text-[11px]"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        —
                      </div>
                    );
                  }
                  return (
                    <div
                      key={key}
                      className="flex min-w-0 flex-col items-center justify-center border-l px-1 py-2 text-center"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <span
                        className="truncate text-[11px] font-bold sm:text-xs"
                        style={{ color: getElementColor(nayeum.element) }}
                      >
                        {nayeum.nameKo}
                      </span>
                      <span
                        className="hidden text-[10px] sm:inline"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {nayeum.hanja}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Row 8: 공망 · 신살 */}
              <div className="grid grid-cols-[54px_repeat(4,minmax(0,1fr))] sm:grid-cols-[88px_repeat(4,minmax(0,1fr))]">
                <div
                  className="flex items-center justify-center px-1 py-2 text-center text-[10px] font-semibold sm:text-xs"
                  style={{
                    color: 'var(--text-muted)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  공망·신살
                </div>
                {orderedPillarKeys.map((key) => {
                  const p = sajuResult.pillars[key];
                  const isGongmang = gongmangSet.has(key);
                  return (
                    <div
                      key={key}
                      className="flex min-w-0 flex-wrap items-center justify-center gap-1 border-l px-1 py-2 text-center"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      {isGongmang && (
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: 'var(--accent-gold-soft)',
                            color: 'var(--accent-gold)',
                          }}
                        >
                          공망
                        </span>
                      )}
                      {p.shensha.slice(0, 2).map((sh) => (
                        <span
                          key={sh}
                          className="max-w-full truncate rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: 'var(--surface-2)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {sh}
                        </span>
                      ))}
                      {!isGongmang && p.shensha.length === 0 && (
                        <span
                          className="text-[10px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          —
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Core Summary Chips */}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div
                className="min-w-0 rounded-xl border p-2.5"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div
                  className="text-[10px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  일간 강약
                </div>
                <div
                  className="mt-0.5 truncate text-xs font-bold sm:text-sm"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {sajuResult.strength.level}{' '}
                  <span
                    className="tabular-nums text-[11px] font-semibold"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    ({sajuResult.strength.score}점)
                  </span>
                </div>
              </div>

              <div
                className="min-w-0 rounded-xl border p-2.5"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div
                  className="text-[10px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  격국 (格局)
                </div>
                <div
                  className="mt-0.5 truncate text-xs font-bold sm:text-sm"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {sajuResult.gyeokguk.name}{' '}
                  <span
                    className="text-[11px] font-medium"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {sajuResult.gyeokguk.hanja}
                  </span>
                </div>
              </div>

              <div
                className="min-w-0 rounded-xl border p-2.5"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div
                  className="text-[10px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  용신 · 희신 · 기신
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs font-bold">
                  <span
                    style={{ color: getElementColor(sajuResult.yongshin.primary) }}
                  >
                    용:{primaryYongMeta.labelKo}({primaryYongMeta.labelHanja})
                  </span>
                  <span
                    style={{
                      color: getElementColor(sajuResult.yongshin.secondary),
                    }}
                  >
                    희:{secondaryYongMeta.labelKo}
                  </span>
                  <span
                    style={{
                      color: getElementColor(sajuResult.yongshin.avoidElement),
                    }}
                  >
                    기:{avoidYongMeta.labelKo}
                  </span>
                </div>
              </div>

              <div
                className="min-w-0 rounded-xl border p-2.5"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div
                  className="text-[10px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  조후 · 공망 ({deepAnalysis.gongmang.xunName})
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs font-bold">
                  <span
                    style={{
                      color: getElementColor(deepAnalysis.johu.supplementElement),
                    }}
                  >
                    {johuSuppMeta.labelKo}({johuSuppMeta.labelHanja})
                  </span>
                  <span
                    className="text-[11px]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    · 공망 {deepAnalysis.gongmang.branches.join('·')}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactions (합·충·형·파·해) & Shensha chips */}
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="text-[11px] font-bold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  합·충·형·파·해:
                </span>
                {sajuResult.interactions.length > 0 ? (
                  sajuResult.interactions.map((inter, idx) => (
                    <span
                      key={`${inter.label}-${idx}`}
                      title={inter.description}
                      className="rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor:
                          inter.sentiment === 'positive'
                            ? getElementTint('wood', 14)
                            : inter.sentiment === 'caution'
                              ? getElementTint('fire', 13)
                              : 'var(--surface-2)',
                        borderColor:
                          inter.sentiment === 'positive'
                            ? getElementBorder('wood', 36)
                            : inter.sentiment === 'caution'
                              ? getElementBorder('fire', 36)
                              : 'var(--border-subtle)',
                        color:
                          inter.sentiment === 'positive'
                            ? 'var(--color-wood)'
                            : inter.sentiment === 'caution'
                              ? 'var(--color-fire)'
                              : 'var(--text-secondary)',
                      }}
                    >
                      {inter.type} · {inter.label}
                    </span>
                  ))
                ) : (
                  <span
                    className="text-[11px]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    특이 합충 없음 (원국 평온)
                  </span>
                )}
              </div>

              {uniqueShensha.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    주요 신살:
                  </span>
                  {uniqueShensha.slice(0, 8).map((sh) => (
                    <span
                      key={`${sh.name}-${sh.pillar}`}
                      title={sh.description}
                      className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor:
                          sh.category === '길신'
                            ? 'var(--accent-gold-soft)'
                            : 'var(--surface-1)',
                        borderColor:
                          sh.category === '길신'
                            ? 'color-mix(in srgb, var(--accent-gold) 38%, transparent)'
                            : 'var(--border-subtle)',
                        color:
                          sh.category === '길신'
                            ? 'var(--accent-gold)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      {sh.name}({sh.hanja})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 3-Tier Cascading Luck Drilldown */}
          <section
            aria-label="대운 세운 월운 3단계 연동 드릴다운"
            className="apple-card min-w-0 space-y-5 p-3.5 sm:p-5"
          >
            {/* Row 1: 10-Year Daewoon Strip */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    className="font-serif-kr text-base font-bold sm:text-lg"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    1단계 · 10년 대운 (大運)
                  </h2>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    대운수 {sajuResult.daewoonStartAge}세 ·{' '}
                    {sajuResult.daewoonDirection}
                  </span>
                </div>
                {selectedDaewoon && (
                  <span
                    className="text-xs font-medium tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    선택: {selectedDaewoon.startAge}~{selectedDaewoon.endAge}세 (
                    {selectedDaewoon.startYear}~{selectedDaewoon.endYear})
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-4 lg:grid-cols-8">
                {sajuResult.daewoon.map((cycle, idx) => {
                  const isSelected = idx === selectedDaewoonIdx;
                  const isCurrent = idx === defaultDaewoonIdx;
                  return (
                    <button
                      key={`${cycle.startYear}-${idx}`}
                      type="button"
                      onClick={() => setSelectedDaewoonIdx(idx)}
                      aria-pressed={isSelected}
                      className="flex min-h-[82px] min-w-0 flex-col items-center justify-between rounded-xl border px-1 py-2 text-center transition-all"
                      style={{
                        backgroundColor: isSelected
                          ? 'var(--accent-gold-soft)'
                          : 'var(--surface-1)',
                        borderColor: isSelected
                          ? 'color-mix(in srgb, var(--accent-gold) 65%, transparent)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <span
                        className="tabular-nums text-[10px] font-bold"
                        style={{
                          color: isSelected
                            ? 'var(--accent-gold)'
                            : 'var(--text-muted)',
                        }}
                      >
                        {cycle.startAge}세{isCurrent ? '·현' : ''}
                      </span>

                      <div className="my-0.5 flex items-baseline gap-0.5 font-serif-kr text-base font-bold sm:text-lg">
                        <span
                          style={{ color: getElementColor(cycle.stem.element) }}
                        >
                          {cycle.stem.hanja}
                        </span>
                        <span
                          style={{
                            color: getElementColor(cycle.branch.element),
                          }}
                        >
                          {cycle.branch.hanja}
                        </span>
                      </div>

                      <span
                        className="text-[11px] font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {cycle.stem.hangul}
                        {cycle.branch.hangul}
                      </span>

                      <span
                        className="w-full truncate text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {cycle.stemTenGod}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: 10-Year Sewoon Strip for Selected Daewoon */}
            <div
              className="space-y-2.5 border-t pt-4"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  className="font-serif-kr text-sm font-bold sm:text-base"
                  style={{ color: 'var(--text-primary)' }}
                >
                  2단계 · 선택 대운의 10년 세운 (歲運)
                </h3>
                <span
                  className="text-[11px] tabular-nums"
                  style={{ color: 'var(--text-muted)' }}
                >
                  선택 연도: {selectedSewoonYear}년
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 lg:grid-cols-10">
                {sewoonList.map((sw) => {
                  const isSelected = sw.year === selectedSewoonYear;
                  const isNow = sw.year === today.year;
                  return (
                    <button
                      key={sw.year}
                      type="button"
                      onClick={() => setSelectedSewoonYear(sw.year)}
                      aria-pressed={isSelected}
                      className="flex min-h-[76px] min-w-0 flex-col items-center justify-between rounded-xl border px-1 py-2 text-center transition-all"
                      style={{
                        backgroundColor: isSelected
                          ? 'var(--accent-gold-soft)'
                          : 'var(--surface-1)',
                        borderColor: isSelected
                          ? 'color-mix(in srgb, var(--accent-gold) 65%, transparent)'
                          : isNow
                            ? 'color-mix(in srgb, var(--color-wood) 45%, transparent)'
                            : 'var(--border-subtle)',
                      }}
                    >
                      <span
                        className="tabular-nums text-[10px] font-bold"
                        style={{
                          color: isSelected
                            ? 'var(--accent-gold)'
                            : isNow
                              ? 'var(--color-wood)'
                              : 'var(--text-muted)',
                        }}
                      >
                        {sw.year}
                      </span>
                      <div className="flex items-baseline gap-0.5 font-serif-kr text-sm font-bold sm:text-base">
                        <span
                          style={{ color: getElementColor(sw.stem.element) }}
                        >
                          {sw.stem.hanja}
                        </span>
                        <span
                          style={{ color: getElementColor(sw.branch.element) }}
                        >
                          {sw.branch.hanja}
                        </span>
                      </div>
                      <span
                        className="text-[10px] font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {sw.stem.hangul}
                        {sw.branch.hangul}
                      </span>
                      <span
                        className="w-full truncate text-[9px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {sw.stemTenGod}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 3: 12-Month Wolwoon Strip for Selected Year */}
            <div
              className="space-y-2.5 border-t pt-4"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  className="font-serif-kr text-sm font-bold sm:text-base"
                  style={{ color: 'var(--text-primary)' }}
                >
                  3단계 · {selectedSewoonYear}년 12개월 월운 (月運)
                </h3>
                <span
                  className="text-[11px]"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  월 카드를 누르면 일진 달력으로 바로 이동합니다
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 lg:grid-cols-12">
                {drilldownMonths.map((mo) => {
                  const isCurrentMonth =
                    selectedSewoonYear === today.year &&
                    mo.month === today.month;
                  return (
                    <button
                      key={mo.month}
                      type="button"
                      onClick={() =>
                        jumpToCalendarDate(
                          selectedSewoonYear,
                          mo.month,
                          isCurrentMonth ? today.day : 1,
                        )
                      }
                      className="flex min-h-[78px] min-w-0 flex-col items-center justify-between rounded-xl border px-1 py-2 text-center transition-all hover:opacity-95"
                      style={{
                        backgroundColor: isCurrentMonth
                          ? 'var(--accent-gold-soft)'
                          : 'var(--surface-1)',
                        borderColor: isCurrentMonth
                          ? 'color-mix(in srgb, var(--accent-gold) 52%, transparent)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <span
                        className="tabular-nums text-[10px] font-bold"
                        style={{
                          color: isCurrentMonth
                            ? 'var(--accent-gold)'
                            : 'var(--text-muted)',
                        }}
                      >
                        {mo.month}월
                      </span>
                      <div className="flex items-baseline gap-0.5 font-serif-kr text-sm font-bold">
                        <span
                          style={{ color: getElementColor(mo.stem.element) }}
                        >
                          {mo.stem.hanja}
                        </span>
                        <span
                          style={{ color: getElementColor(mo.branch.element) }}
                        >
                          {mo.branch.hanja}
                        </span>
                      </div>
                      <span
                        className="text-[10px] font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {mo.stem.hangul}
                        {mo.branch.hangul}
                      </span>
                      <span
                        className="w-full truncate text-[9px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {mo.stemTenGod} · {mo.score}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Cross-discipline Navigation Bar */}
          <section
            aria-label="다른 명리·점술 분야로 이어보기"
            className="apple-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <div
                className="text-xs font-bold sm:text-sm"
                style={{ color: 'var(--text-primary)' }}
              >
                이 명식으로 다른 고전 풀이 이어보기
              </div>
              <p
                className="text-[11px]"
                style={{ color: 'var(--text-muted)' }}
              >
                입력된 생년월일시가 정통사주·토정비결·주역점에 그대로 연동됩니다
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSwitchMode('saju')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: 'var(--accent-gold-ink, var(--bg-canvas))',
                }}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>서화의 정통사주 풀이</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onSwitchMode('tojeong')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>토정비결 보기</span>
              </button>

              <button
                type="button"
                onClick={() => onSwitchMode('iching')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Compass className="h-3.5 w-3.5 shrink-0" />
                <span>주역점 치기</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 2: 일진·택일 달력 (Monthly Calendar & 12-Sijin Detail)
         ===================================================================== */}
      {subTab === 'calendar' && (
        <div className="min-w-0 space-y-5">
          <section
            aria-label="월간 만세력 일진 달력"
            className="apple-card min-w-0 space-y-3.5 p-3 sm:p-5"
          >
            {/* Calendar Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStepCalendarMonth(-1)}
                  aria-label="이전 달"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <select
                  aria-label="달력 연도 선택"
                  value={calYear}
                  onChange={(e) => setCalYear(clampYear(Number(e.target.value)))}
                  className="min-h-[36px] rounded-xl border px-2 py-1 text-xs font-bold tabular-nums outline-none sm:px-2.5 sm:text-sm"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}년
                    </option>
                  ))}
                </select>

                <select
                  aria-label="달력 월 선택"
                  value={calMonth}
                  onChange={(e) => setCalMonth(Number(e.target.value))}
                  className="min-h-[36px] rounded-xl border px-2 py-1 text-xs font-bold tabular-nums outline-none sm:px-2.5 sm:text-sm"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}월
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => handleStepCalendarMonth(1)}
                  aria-label="다음 달"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  jumpToCalendarDate(today.year, today.month, today.day)
                }
                className="min-h-[36px] rounded-full px-3.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  border:
                    '1px solid color-mix(in srgb, var(--accent-gold) 44%, transparent)',
                  color: 'var(--accent-gold)',
                }}
              >
                오늘
              </button>
            </div>

            {/* 세차 · 월건 & 24절기 입절 KST 배너 */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--surface-1)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">
                  <span style={{ color: 'var(--text-muted)' }}>세차 </span>
                  <span
                    className="font-serif-kr"
                    style={{
                      color: getElementColor(
                        calendarMonth.yearGapja.stemElement,
                      ),
                    }}
                  >
                    {calendarMonth.yearGapja.korean}(
                    {calendarMonth.yearGapja.hanja})
                  </span>
                </span>
                <span style={{ color: 'var(--border-strong)' }}>·</span>
                <span className="font-bold">
                  <span style={{ color: 'var(--text-muted)' }}>월건 </span>
                  <span
                    className="font-serif-kr"
                    style={{
                      color: getElementColor(
                        calendarMonth.monthGapja.stemElement,
                      ),
                    }}
                  >
                    {calendarMonth.monthGapja.korean}(
                    {calendarMonth.monthGapja.hanja})
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {calendarMonth.solarTermsInMonth.map((term) => (
                  <span
                    key={term.index}
                    className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: term.isJie
                        ? 'var(--accent-gold-soft)'
                        : 'var(--surface-2)',
                      color: term.isJie
                        ? 'var(--accent-gold)'
                        : 'var(--text-secondary)',
                    }}
                  >
                    {term.name}({term.hanja}) {term.dateKst.slice(5)}{' '}
                    {term.timeKst}
                  </span>
                ))}
              </div>
            </div>

            {/* 7-Column Weekday Header */}
            <div className="grid grid-cols-7 gap-1 text-center sm:gap-1.5">
              {WEEKDAY_HEADERS.map((wd, idx) => (
                <div
                  key={wd}
                  className="py-1 text-[11px] font-bold sm:text-xs"
                  style={{
                    color:
                      idx === 0
                        ? 'var(--color-fire)'
                        : idx === 6
                          ? 'var(--color-water)'
                          : 'var(--text-muted)',
                  }}
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* 42-Cell Calendar Grid */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {calendarMonth.days.map((cell) => {
                const isSelected =
                  cell.solar.year === selDate.year &&
                  cell.solar.month === selDate.month &&
                  cell.solar.day === selDate.day;
                const rel = cell.userRelation;
                const relStyle = rel
                  ? getUserRelationStyle(rel.relationTag)
                  : null;
                const dayColor =
                  cell.weekday === 0
                    ? 'var(--color-fire)'
                    : cell.weekday === 6
                      ? 'var(--color-water)'
                      : 'var(--text-primary)';

                return (
                  <button
                    key={`${cell.solar.year}-${cell.solar.month}-${cell.solar.day}`}
                    type="button"
                    onClick={() => {
                      setSelDate({
                        year: cell.solar.year,
                        month: cell.solar.month,
                        day: cell.solar.day,
                      });
                      if (!cell.isCurrentMonth) {
                        setCalYear(cell.solar.year);
                        setCalMonth(cell.solar.month);
                      }
                    }}
                    aria-pressed={isSelected}
                    className="relative flex min-h-[66px] min-w-0 flex-col items-center justify-between overflow-hidden rounded-xl border px-0.5 py-1 text-center transition-all sm:min-h-[88px] sm:px-1.5 sm:py-1.5"
                    style={{
                      opacity: cell.isCurrentMonth ? 1 : 0.42,
                      backgroundColor: isSelected
                        ? 'var(--accent-gold-soft)'
                        : cell.isToday
                          ? 'color-mix(in srgb, var(--accent-gold) 10%, var(--surface-1))'
                          : 'var(--surface-1)',
                      borderColor: isSelected
                        ? 'var(--accent-gold)'
                        : cell.isToday
                          ? 'color-mix(in srgb, var(--accent-gold) 50%, transparent)'
                          : 'var(--border-subtle)',
                    }}
                  >
                    {/* Top Row: Solar Day + 손없는날 Gold Dot */}
                    <div className="flex w-full items-center justify-between gap-0.5 px-0.5">
                      <span
                        className="tabular-nums text-[11px] leading-none font-bold sm:text-sm"
                        style={{ color: dayColor }}
                      >
                        {cell.solar.day}
                      </span>
                      {cell.isSonEomneunNal && (
                        <span
                          title="손없는날"
                          aria-label="손없는날"
                          className="h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2"
                          style={{ backgroundColor: 'var(--accent-gold)' }}
                        />
                      )}
                    </div>

                    {/* Lunar Label */}
                    <span
                      className="w-full truncate tabular-nums text-[9px] leading-tight sm:text-[10px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {cell.lunar.label}
                    </span>

                    {/* 60-Gapja 일진 */}
                    <span
                      className="w-full truncate font-serif-kr text-[10px] leading-tight font-bold sm:text-xs"
                      style={{
                        color: getElementColor(cell.dayGapja.stemElement),
                      }}
                    >
                      {cell.dayGapja.korean}
                      <span className="hidden sm:inline">
                        ({cell.dayGapja.hanja})
                      </span>
                    </span>

                    {/* Bottom Tag: Solar Term OR User Relation */}
                    <div className="flex w-full items-center justify-center gap-0.5 overflow-hidden">
                      {cell.solarTerm ? (
                        <span
                          className="max-w-full truncate rounded px-1 text-[9px] leading-tight font-bold"
                          style={{
                            backgroundColor: 'var(--accent-gold-soft)',
                            color: 'var(--accent-gold)',
                          }}
                        >
                          {cell.solarTerm.name}
                        </span>
                      ) : rel && rel.relationTag !== '평' && relStyle ? (
                        <span
                          className="max-w-full truncate rounded px-1 text-[9px] leading-tight font-bold"
                          style={{
                            backgroundColor: relStyle.bg,
                            color: relStyle.color,
                          }}
                        >
                          {rel.relationTag}
                        </span>
                      ) : rel ? (
                        <span
                          className="hidden max-w-full truncate text-[9px] leading-tight sm:inline"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {rel.stemTenGod}
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div
              className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px]"
              style={{ color: 'var(--text-muted)' }}
            >
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent-gold)' }}
                />
                손없는날 (음력 9·10·19·20·29·30일)
              </span>
              <span>· 절기 배지 (24절기 입절일)</span>
              <span>· 귀인 / 합 / 충 (내 사주 일주 기준)</span>
            </div>
          </section>

          {/* Selected Day Detail Card */}
          <section
            aria-label="선택 일진 상세 · 택일 · 12시진 시주표"
            className="apple-card min-w-0 space-y-4 p-4 sm:p-5"
          >
            {/* Date Header */}
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2
                    className="font-serif-kr text-lg font-bold tabular-nums sm:text-xl"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {selectedDayDetail.solar.year}년{' '}
                    {selectedDayDetail.solar.month}월{' '}
                    {selectedDayDetail.solar.day}일 (
                    {selectedDayDetail.weekdayKo})
                  </h2>
                  {selectedDayDetail.isSonEomneunNal && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--accent-gold-soft)',
                        color: 'var(--accent-gold)',
                      }}
                    >
                      손없는날
                    </span>
                  )}
                  {selectedDayDetail.solarTermContext.termToday && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                      style={{
                        backgroundColor: getElementTint('wood', 16),
                        color: 'var(--color-wood)',
                      }}
                    >
                      {selectedDayDetail.solarTermContext.termToday.name}(
                      {selectedDayDetail.solarTermContext.termToday.hanja}){' '}
                      {selectedDayDetail.solarTermContext.termToday.timeKst} KST
                    </span>
                  )}
                </div>

                <p
                  className="text-xs tabular-nums"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  음력 {selectedDayDetail.lunar.year}년{' '}
                  {selectedDayDetail.lunar.isLeapMonth ? '윤' : ''}
                  {selectedDayDetail.lunar.month}월{' '}
                  {selectedDayDetail.lunar.day}일 · 절기{' '}
                  {selectedDayDetail.solarTermContext.currentTermName} (
                  {selectedDayDetail.solarTermContext.prevJieDateKst} ~{' '}
                  {selectedDayDetail.solarTermContext.nextJieDateKst})
                </p>
              </div>

              {selectedDayDetail.userRelation && (
                <div
                  className="flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-xs"
                  style={{
                    backgroundColor: getUserRelationStyle(
                      selectedDayDetail.userRelation.relationTag,
                    ).bg,
                    borderColor: getUserRelationStyle(
                      selectedDayDetail.userRelation.relationTag,
                    ).border,
                    color: getUserRelationStyle(
                      selectedDayDetail.userRelation.relationTag,
                    ).color,
                  }}
                >
                  <span className="font-bold">
                    내 일주와 {selectedDayDetail.userRelation.relationTag}
                  </span>
                  <span className="tabular-nums font-bold">
                    {selectedDayDetail.userRelation.score}점
                  </span>
                </div>
              )}
            </div>

            {/* 세차 · 월건 · 일진 · 납음 4-Card Strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: '세차 (年柱)', g: selectedDayDetail.yearGapja },
                { label: '월건 (月柱)', g: selectedDayDetail.monthGapja },
                { label: '일진 (日柱)', g: selectedDayDetail.dayGapja },
              ].map((item) => (
                <div
                  key={item.label}
                  className="min-w-0 rounded-xl border p-3"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="text-[10px] font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {item.label}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span
                      className="font-serif-kr text-lg font-bold"
                      style={{ color: getElementColor(item.g.stemElement) }}
                    >
                      {item.g.hanja}
                    </span>
                    <span
                      className="text-xs font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.g.korean}
                    </span>
                  </div>
                  <div
                    className="mt-0.5 truncate text-[10px]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {item.g.nayeumName}
                  </div>
                </div>
              ))}

              <div
                className="min-w-0 rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div
                  className="text-[10px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  일진 납음 · 십성
                </div>
                <div
                  className="mt-1 truncate font-serif-kr text-sm font-bold"
                  style={{
                    color: getElementColor(selectedDayDetail.nayeum.element),
                  }}
                >
                  {selectedDayDetail.nayeum.nameKo} (
                  {selectedDayDetail.nayeum.hanja})
                </div>
                <div
                  className="mt-0.5 truncate text-[10px]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {selectedDayDetail.userRelation
                    ? `${selectedDayDetail.userRelation.stemTenGod}·${selectedDayDetail.userRelation.branchTenGod} · ${selectedDayDetail.userRelation.twelveStage}`
                    : selectedDayDetail.nayeum.metaphor}
                </div>
              </div>
            </div>

            {/* 12건제 & 28수 Grid */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {/* 12건제 + 택일 적합도 */}
              <div
                className="min-w-0 space-y-2.5 rounded-2xl border p-3.5"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className="text-xs font-bold sm:text-sm"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    12건제 · {selectedDayDetail.twelveOfficer.name}일 (
                    {selectedDayDetail.twelveOfficer.hanja}日)
                  </div>
                  <span
                    className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: getOfficerQualityStyle(
                        selectedDayDetail.twelveOfficer.quality,
                      ).bg,
                      borderColor: getOfficerQualityStyle(
                        selectedDayDetail.twelveOfficer.quality,
                      ).border,
                      color: getOfficerQualityStyle(
                        selectedDayDetail.twelveOfficer.quality,
                      ).color,
                    }}
                  >
                    {selectedDayDetail.twelveOfficer.quality}일
                  </span>
                </div>

                <p
                  className="text-xs leading-relaxed break-keep"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {selectedDayDetail.twelveOfficer.summary}
                </p>

                <div className="grid grid-cols-4 gap-1.5">
                  {TAEKIL_PURPOSES.map((purpose) => {
                    const suit =
                      selectedDayDetail.twelveOfficer.suitability[purpose];
                    const st = getSuitabilityStyle(suit);
                    return (
                      <div
                        key={purpose}
                        className="flex min-w-0 flex-col items-center rounded-xl border px-1.5 py-1.5 text-center"
                        style={{
                          backgroundColor: st.bg,
                          borderColor: st.border,
                        }}
                      >
                        <span
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {purpose}
                        </span>
                        <span
                          className="text-xs font-bold"
                          style={{ color: st.color }}
                        >
                          {suit}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 28수 */}
              <div
                className="min-w-0 space-y-2.5 rounded-2xl border p-3.5"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className="text-xs font-bold sm:text-sm"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    28수 · {selectedDayDetail.twentyEightMansion.name}수 (
                    {selectedDayDetail.twentyEightMansion.hanja}宿)
                  </div>
                  <span
                    className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: getOfficerQualityStyle(
                        selectedDayDetail.twentyEightMansion.quality,
                      ).bg,
                      borderColor: getOfficerQualityStyle(
                        selectedDayDetail.twentyEightMansion.quality,
                      ).border,
                      color: getOfficerQualityStyle(
                        selectedDayDetail.twentyEightMansion.quality,
                      ).color,
                    }}
                  >
                    {selectedDayDetail.twentyEightMansion.quality}
                  </span>
                </div>

                <div
                  className="flex flex-wrap items-center gap-2 text-xs"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span>
                    상징 동물: {selectedDayDetail.twentyEightMansion.animal}
                  </span>
                  <span>·</span>
                  <span>
                    칠요(七曜): {selectedDayDetail.twentyEightMansion.element}
                  </span>
                </div>

                <p
                  className="text-xs leading-relaxed break-keep"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {selectedDayDetail.twentyEightMansion.summary}
                </p>
              </div>
            </div>

            {/* 12시진 (자~해시) 시주표 */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  className="font-serif-kr text-sm font-bold sm:text-base"
                  style={{ color: 'var(--text-primary)' }}
                >
                  12시진 시주표 (자시 ~ 해시 · KST 기준)
                </h3>
                <span
                  className="text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  황도(黃道) 길시 강조
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {selectedDayDetail.hourPillars.map((hp) => (
                  <div
                    key={hp.branchIndex}
                    className="min-w-0 rounded-xl border p-2.5"
                    style={{
                      backgroundColor: hp.isAuspicious
                        ? 'color-mix(in srgb, var(--accent-gold) 8%, var(--surface-1))'
                        : 'var(--surface-1)',
                      borderColor: hp.isAuspicious
                        ? 'color-mix(in srgb, var(--accent-gold) 40%, transparent)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="text-xs font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {hp.branchKo}
                        <span
                          className="ml-0.5 text-[10px] font-medium"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          ({hp.branchHanja})
                        </span>
                      </span>
                      <span
                        className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: hp.isAuspicious
                            ? 'var(--accent-gold-soft)'
                            : 'var(--surface-2)',
                          color: hp.isAuspicious
                            ? 'var(--accent-gold)'
                            : 'var(--text-muted)',
                        }}
                      >
                        {hp.isAuspicious ? `길·${hp.hourGod}` : hp.hourGod}
                      </span>
                    </div>

                    <div
                      className="mt-1 tabular-nums text-[10px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {hp.timeRange}
                    </div>

                    <div className="mt-1.5 flex items-baseline justify-between gap-1">
                      <span
                        className="font-serif-kr text-sm font-bold"
                        style={{ color: getElementColor(hp.stemElement) }}
                      >
                        {hp.gapjaHanja} · {hp.gapjaKo}
                      </span>
                      {hp.tenGod && (
                        <span
                          className="truncate text-[10px] font-semibold"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {hp.tenGod}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 3: 절기·변환·검색 (Converter, 60-Gapja Search, 24 Solar Terms)
         ===================================================================== */}
      {subTab === 'tools' && (
        <div className="min-w-0 space-y-5">
          {/* 1. 양력 ↔ 음력(윤달) 변환기 */}
          <section
            aria-label="양력 음력 변환기"
            className="apple-card min-w-0 space-y-4 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                className="font-serif-kr text-base font-bold sm:text-lg"
                style={{ color: 'var(--text-primary)' }}
              >
                양력 ↔ 음력(윤달) 정밀 변환기
              </h2>

              <div
                className="grid grid-cols-2 gap-1 rounded-xl p-1"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {(
                  [
                    { id: 'solar-to-lunar', label: '양력 → 음력' },
                    { id: 'lunar-to-solar', label: '음력 → 양력' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setConvDirection(d.id)}
                    aria-pressed={convDirection === d.id}
                    className="min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition-colors"
                    style={{
                      backgroundColor:
                        convDirection === d.id
                          ? 'var(--accent-gold)'
                          : 'transparent',
                      color:
                        convDirection === d.id
                          ? 'var(--accent-gold-ink, var(--bg-canvas))'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              <label className="block space-y-1">
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  연도 (1900–2100)
                </span>
                <input
                  type="number"
                  min={MANSERYEOK_MIN_YEAR}
                  max={MANSERYEOK_MAX_YEAR}
                  value={convYear}
                  onChange={(e) => setConvYear(Number(e.target.value))}
                  className="min-h-[38px] w-full rounded-xl border px-2.5 text-sm tabular-nums outline-none"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>

              <label className="block space-y-1">
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  월
                </span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={convMonth}
                  onChange={(e) => setConvMonth(Number(e.target.value))}
                  className="min-h-[38px] w-full rounded-xl border px-2.5 text-sm tabular-nums outline-none"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>

              <label className="block space-y-1">
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  일
                </span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={convDay}
                  onChange={(e) => setConvDay(Number(e.target.value))}
                  className="min-h-[38px] w-full rounded-xl border px-2.5 text-sm tabular-nums outline-none"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>

              {convDirection === 'lunar-to-solar' && (
                <div className="col-span-3 flex items-end sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => setConvLeap((v) => !v)}
                    aria-pressed={convLeap}
                    className="min-h-[38px] w-full rounded-xl border px-2.5 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: convLeap
                        ? 'var(--accent-gold-soft)'
                        : 'var(--surface-1)',
                      borderColor: convLeap
                        ? 'color-mix(in srgb, var(--accent-gold) 45%, transparent)'
                        : 'var(--border-subtle)',
                      color: convLeap
                        ? 'var(--accent-gold)'
                        : 'var(--text-secondary)',
                    }}
                  >
                    {convLeap ? '윤달 선택됨' : '평달 (윤달 토글)'}
                  </button>
                </div>
              )}
            </div>

            {convDirection === 'lunar-to-solar' && (
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {clampYear(convYear || today.year)}년 윤달 안내:{' '}
                {convLeapMonthOfYear > 0
                  ? `음력 윤${convLeapMonthOfYear}월이 있는 해입니다.`
                  : '윤달이 없는 평년입니다.'}
              </p>
            )}

            {/* Instant Conversion Result Card */}
            <div
              className="flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
              style={{
                backgroundColor: 'var(--surface-1)',
                borderColor:
                  'color-mix(in srgb, var(--accent-gold) 36%, var(--border-subtle))',
              }}
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold tabular-nums">
                  <span style={{ color: 'var(--text-primary)' }}>
                    양력 {convResult.solar.year}년 {convResult.solar.month}월{' '}
                    {convResult.solar.day}일 ({convResult.weekdayKo})
                  </span>
                  {convResult.isSonEomneunNal && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--accent-gold-soft)',
                        color: 'var(--accent-gold)',
                      }}
                    >
                      손없는날
                    </span>
                  )}
                </div>

                <div
                  className="text-xs font-semibold tabular-nums"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  음력 {convResult.lunar.year}년{' '}
                  {convResult.lunar.isLeapMonth ? '윤' : ''}
                  {convResult.lunar.month}월 {convResult.lunar.day}일 · 절기{' '}
                  {convResult.solarTermName}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span>
                    <span style={{ color: 'var(--text-muted)' }}>세차 </span>
                    <strong
                      style={{
                        color: getElementColor(convResult.yearGapja.stemElement),
                      }}
                    >
                      {convResult.yearGapja.korean}({convResult.yearGapja.hanja})
                    </strong>
                  </span>
                  <span>
                    <span style={{ color: 'var(--text-muted)' }}>월건 </span>
                    <strong
                      style={{
                        color: getElementColor(
                          convResult.monthGapja.stemElement,
                        ),
                      }}
                    >
                      {convResult.monthGapja.korean}(
                      {convResult.monthGapja.hanja})
                    </strong>
                  </span>
                  <span>
                    <span style={{ color: 'var(--text-muted)' }}>일진 </span>
                    <strong
                      style={{
                        color: getElementColor(convResult.dayGapja.stemElement),
                      }}
                    >
                      {convResult.dayGapja.korean}({convResult.dayGapja.hanja})
                    </strong>
                  </span>
                </div>

                {convResult.adjusted && (
                  <p
                    className="text-[11px]"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    입력 날짜가 해당 월의 유효 범위로 자동 보정되었습니다.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  jumpToCalendarDate(
                    convResult.solar.year,
                    convResult.solar.month,
                    convResult.solar.day,
                  )
                }
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: 'var(--accent-gold-ink, var(--bg-canvas))',
                }}
              >
                <span>달력에서 보기</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </section>

          {/* 2. 60갑자 일진 역검색 */}
          <section
            aria-label="60갑자 일진 역검색"
            className="apple-card min-w-0 space-y-4 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Search
                  className="h-4 w-4 shrink-0"
                  style={{ color: 'var(--accent-gold)' }}
                />
                <h2
                  className="font-serif-kr text-base font-bold sm:text-lg"
                  style={{ color: 'var(--text-primary)' }}
                >
                  60갑자 일진 역검색
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSearchGapjaIdx(natalDayGapjaIndex)}
                className="min-h-[34px] rounded-full border px-3 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-gold)',
                }}
              >
                내 일주 ({sajuResult.pillars.day.stem.hangul}
                {sajuResult.pillars.day.branch.hangul}) 선택
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  검색 연도
                </span>
                <select
                  aria-label="60갑자 검색 연도"
                  value={clampYear(searchYear)}
                  onChange={(e) => setSearchYear(clampYear(Number(e.target.value)))}
                  className="min-h-[38px] w-full rounded-xl border px-3 text-sm font-semibold tabular-nums outline-none"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}년
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  찾을 60갑자 일진
                </span>
                <select
                  aria-label="찾을 60갑자 일진 선택"
                  value={searchGapjaIdx}
                  onChange={(e) => setSearchGapjaIdx(Number(e.target.value))}
                  className="min-h-[38px] w-full rounded-xl border px-3 text-sm font-semibold outline-none"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {SIXTY_GAPJA.map((g) => (
                    <option key={g.index} value={g.index}>
                      {pad2(g.index + 1)}. {g.hangul} ({g.hanja})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {gapjaHits.map((hit) => {
                const offStyle = getOfficerQualityStyle(
                  hit.twelveOfficer.quality,
                );
                return (
                  <div
                    key={`${hit.solar.year}-${hit.solar.month}-${hit.solar.day}`}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-xl border p-3"
                    style={{
                      backgroundColor: 'var(--surface-1)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div
                        className="truncate text-xs font-bold tabular-nums sm:text-sm"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {hit.solar.year}.{pad2(hit.solar.month)}.
                        {pad2(hit.solar.day)} ({hit.weekdayKo.slice(0, 1)})
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className="tabular-nums"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          음 {hit.lunar.label}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: offStyle.bg,
                            color: offStyle.color,
                          }}
                        >
                          {hit.twelveOfficer.name}({hit.twelveOfficer.hanja})
                        </span>
                        {hit.isSonEomneunNal && (
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--accent-gold-soft)',
                              color: 'var(--accent-gold)',
                            }}
                          >
                            손없음
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        jumpToCalendarDate(
                          hit.solar.year,
                          hit.solar.month,
                          hit.solar.day,
                        )
                      }
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span>달력</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. 연간 24절기 입절표 */}
          <section
            aria-label="연간 24절기 입절표"
            className="apple-card min-w-0 space-y-3.5 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  className="font-serif-kr text-base font-bold sm:text-lg"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {termsYear}년 24절기 입절표 (KST)
                </h2>
                <p
                  className="text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  천문 시황경 기준 절입(월주 교체 기준) 및 중기 시각 · 행 클릭
                  시 달력 이동
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="이전 연도 절기"
                  onClick={() => setTermsYear((y) => clampYear(y - 1))}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  aria-label="24절기 조회 연도"
                  value={termsYear}
                  onChange={(e) => setTermsYear(clampYear(Number(e.target.value)))}
                  className="min-h-[36px] rounded-xl border px-2.5 text-xs font-bold tabular-nums outline-none sm:text-sm"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}년
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="다음 연도 절기"
                  onClick={() => setTermsYear((y) => clampYear(y + 1))}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              className="overflow-hidden rounded-2xl border"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--surface-1)',
              }}
            >
              {/* Table Header */}
              <div
                className="grid grid-cols-[minmax(0,1.2fr)_56px_minmax(0,1.3fr)] border-b px-3 py-2 text-[11px] font-bold sm:grid-cols-[44px_minmax(0,1.2fr)_72px_72px_72px_minmax(0,1.3fr)]"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <span className="hidden sm:inline">순번</span>
                <span>절기명</span>
                <span>구분</span>
                <span className="hidden sm:inline">월건</span>
                <span className="hidden sm:inline">황경</span>
                <span className="text-right">입절 시각 (KST)</span>
              </div>

              {/* Rows */}
              <div
                className="divide-y"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {yearSolarTerms.map((term) => {
                  const [ty, tm, td] = term.dateKst.split('-').map(Number);
                  return (
                    <button
                      key={term.index}
                      type="button"
                      onClick={() => jumpToCalendarDate(ty, tm, td)}
                      className="grid min-h-[42px] w-full grid-cols-[minmax(0,1.2fr)_56px_minmax(0,1.3fr)] items-center px-3 py-2 text-left text-xs transition-colors hover:opacity-90 sm:grid-cols-[44px_minmax(0,1.2fr)_72px_72px_72px_minmax(0,1.3fr)]"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: term.isJie
                          ? 'color-mix(in srgb, var(--accent-gold) 4%, transparent)'
                          : 'transparent',
                      }}
                    >
                      <span
                        className="hidden tabular-nums text-[11px] sm:inline"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {pad2(term.order + 1)}
                      </span>
                      <span
                        className="truncate font-serif-kr font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {term.name}{' '}
                        <span
                          className="text-[11px] font-medium"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          ({term.hanja})
                        </span>
                      </span>
                      <span>
                        <span
                          className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: term.isJie
                              ? 'var(--accent-gold-soft)'
                              : 'var(--surface-2)',
                            color: term.isJie
                              ? 'var(--accent-gold)'
                              : 'var(--text-muted)',
                          }}
                        >
                          {term.isJie ? '절입' : '중기'}
                        </span>
                      </span>
                      <span
                        className="hidden text-[11px] font-medium sm:inline"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {term.monthBranchKo}
                      </span>
                      <span
                        className="hidden tabular-nums text-[11px] sm:inline"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {term.longitudeDeg}°
                      </span>
                      <span
                        className="text-right font-mono-spec text-[11px] font-semibold tabular-nums sm:text-xs"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {term.dateKst} {term.timeKst}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

export default ManseryeokView;
