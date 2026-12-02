import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Heart,
  HeartPulse,
  MapPin,
  Share2,
  Sparkles,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { formatLongitudeKo, resolveBirthLocation } from '../../engine/birthPlace';
import { ELEMENT_META } from '../../engine/constants';
import { solarToLunar } from '../../engine/lunarTable';
import {
  calculateTojeong,
  encodeTojeongShare,
  type TojeongGrade,
} from '../../engine/tojeongEngine';
import type {
  BirthInput,
  CalendarType,
  Gender,
} from '../../types/saju';

export interface TojeongViewProps {
  activeProfile: BirthInput;
  onUpdateProfile: (input: BirthInput) => void;
  initialTargetYear?: number;
  onSwitchMode?: (mode: 'saju' | 'tojeong' | 'iching') => void;
}

const MIN_TARGET_YEAR = 1950;
const MAX_TARGET_YEAR = 2050;

function clampTargetYear(year: number): number {
  const safe = Number.isFinite(year) ? Math.trunc(year) : new Date().getFullYear();
  return Math.max(MIN_TARGET_YEAR, Math.min(MAX_TARGET_YEAR, safe));
}

function getDaysInSolarMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function getGradeColorVar(grade: TojeongGrade): string {
  switch (grade) {
    case '대길':
      return 'var(--accent-gold)';
    case '길':
      return 'var(--color-wood)';
    case '평길':
      return 'var(--color-water)';
    case '주의':
      return 'var(--color-fire)';
  }
}

function getGradeSubtitle(grade: TojeongGrade): string {
  switch (grade) {
    case '대길':
      return '크게 열리고 빛나는 상운';
    case '길':
      return '순리대로 뻗어가는 순항운';
    case '평길':
      return '안정과 실속이 깃든 평온운';
    case '주의':
      return '내실을 다지며 지키는 신중운';
  }
}

function getDomainIcon(label: string) {
  if (label.includes('재물')) return Wallet;
  if (label.includes('성취')) return Briefcase;
  if (label.includes('대인')) return Heart;
  if (label.includes('건강')) return HeartPulse;
  return Users;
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

export function TojeongView({
  activeProfile,
  onUpdateProfile,
  initialTargetYear,
  onSwitchMode,
}: TojeongViewProps) {
  const now = useMemo(() => new Date(), []);
  const currentSolarYear = now.getFullYear();
  const currentLunar = useMemo(
    () =>
      solarToLunar(
        now.getFullYear(),
        now.getMonth() + 1,
        now.getDate()
      ),
    [now]
  );

  const [targetYear, setTargetYear] = useState<number>(() =>
    clampTargetYear(initialTargetYear ?? currentSolarYear)
  );
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [formulaOpen, setFormulaOpen] = useState<boolean>(false);
  const [selectedMonth, setSelectedMonth] = useState<number>(
    currentLunar.month
  );
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Inline editor draft state synchronized with activeProfile
  const [draftName, setDraftName] = useState<string>(activeProfile.name || '');
  const [draftGender, setDraftGender] = useState<Gender>(activeProfile.gender);
  const [draftCalendar, setDraftCalendar] = useState<CalendarType>(
    activeProfile.calendarType
  );
  const [draftLeap, setDraftLeap] = useState<boolean>(
    Boolean(activeProfile.isLeapMonth)
  );
  const [draftYear, setDraftYear] = useState<number>(activeProfile.year);
  const [draftMonth, setDraftMonth] = useState<number>(activeProfile.month);
  const [draftDay, setDraftDay] = useState<number>(activeProfile.day);
  const [draftHour, setDraftHour] = useState<number>(activeProfile.hour);
  const [draftMinute, setDraftMinute] = useState<number>(activeProfile.minute);
  const [draftUnknownTime, setDraftUnknownTime] = useState<boolean>(
    Boolean(activeProfile.unknownTime)
  );

  useEffect(() => {
    if (typeof initialTargetYear === 'number' && Number.isFinite(initialTargetYear)) {
      setTargetYear(clampTargetYear(initialTargetYear));
    }
  }, [initialTargetYear]);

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
  }, [activeProfile]);

  const segmentedYears = useMemo(() => {
    const base = Math.max(
      MIN_TARGET_YEAR + 1,
      Math.min(MAX_TARGET_YEAR - 2, currentSolarYear)
    );
    return [base - 1, base, base + 1, base + 2];
  }, [currentSolarYear]);

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = MIN_TARGET_YEAR; y <= MAX_TARGET_YEAR; y++) {
      years.push(y);
    }
    return years;
  }, []);

  const resolvedPlace = useMemo(
    () => resolveBirthLocation(activeProfile),
    [activeProfile]
  );

  const result = useMemo(
    () => calculateTojeong(activeProfile, targetYear),
    [activeProfile, targetYear]
  );

  const activeMonthItem = useMemo(
    () =>
      result.months.find((m) => m.month === selectedMonth) ?? result.months[0],
    [result.months, selectedMonth]
  );

  const draftMaxDay = useMemo(() => {
    if (draftCalendar === 'lunar') return 30;
    const safeY = Math.max(1900, Math.min(2100, draftYear || 1995));
    const safeM = Math.max(1, Math.min(12, draftMonth || 1));
    return getDaysInSolarMonth(safeY, safeM);
  }, [draftCalendar, draftYear, draftMonth]);

  const handleApplyProfileEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const clampedY = Math.max(1900, Math.min(2100, Math.round(draftYear || 1995)));
    const clampedM = Math.max(1, Math.min(12, Math.round(draftMonth || 1)));
    const maxD =
      draftCalendar === 'lunar' ? 30 : getDaysInSolarMonth(clampedY, clampedM);
    const clampedD = Math.max(1, Math.min(maxD, Math.round(draftDay || 1)));

    onUpdateProfile({
      ...activeProfile,
      name: draftName.trim().slice(0, 24) || '무명',
      gender: draftGender,
      calendarType: draftCalendar,
      isLeapMonth: draftCalendar === 'lunar' ? draftLeap : false,
      year: clampedY,
      month: clampedM,
      day: clampedD,
      hour: draftUnknownTime ? 12 : Math.max(0, Math.min(23, draftHour)),
      minute: draftUnknownTime ? 0 : Math.max(0, Math.min(59, draftMinute)),
      unknownTime: draftUnknownTime,
    });
    setEditorOpen(false);
  };

  const handleCopyShareLink = async () => {
    const token = encodeTojeongShare(activeProfile, targetYear);
    const baseUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://cheongmyeong-saju.vercel.app/';
    const url = `${baseUrl}?m=tojeong&tj=${token}`;
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedLink(true);
      setCopyFeedback('무료 토정비결 결과 링크가 복사되었습니다');
    } else {
      setCopyFeedback('브라우저 보안 설정으로 복사가 차단되었습니다');
    }
    window.setTimeout(() => {
      setCopiedLink(false);
      setCopyFeedback(null);
    }, 2200);
  };

  const gradeColor = getGradeColorVar(result.grade);
  const elMeta = ELEMENT_META[result.luckyPrescription.elementKey];
  const birthTimeLabel = activeProfile.unknownTime
    ? '시간 미상'
    : `${pad2(activeProfile.hour)}:${pad2(activeProfile.minute)}`;

  return (
    <section
      aria-label="이지함 정통 토정비결 144괘"
      className="mx-auto w-full max-w-4xl min-w-0 space-y-5 overflow-x-clip px-3 py-4 sm:px-5 sm:py-6"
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
              color: 'var(--bg-canvas)',
            }}
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{copyFeedback}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          1. Header Card: Target Year Segmented Pills + Active Profile Summary
         ===================================================================== */}
      <header
        className="min-w-0 p-4 sm:p-6"
        style={{
          backgroundColor: 'var(--surface-glass)',
          backdropFilter: 'blur(var(--glass-blur, 16px))',
          WebkitBackdropFilter: 'blur(var(--glass-blur, 16px))',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  border: '1px solid color-mix(in srgb, var(--accent-gold) 35%, transparent)',
                  color: 'var(--accent-gold)',
                }}
              >
                <BookOpen className="h-3 w-3" />
                이지함 《토정비결》 정통 144괘
              </span>
              <span
                className="font-mono-spec rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                {result.formulaBreakdown.taeseGapja}
              </span>
            </div>

            <h1
              className="font-serif-kr text-2xl font-bold tracking-tight break-keep sm:text-3xl"
              style={{ color: 'var(--text-primary)' }}
            >
              {targetYear}년 토정비결
            </h1>
            <p
              className="text-xs leading-relaxed break-keep sm:text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              태세·월건·일진수를 합산하는 정통 작괘법으로 한 해의 큰 물길과 음력 12달의 흐름을 살핍니다.
            </p>
          </div>

          {/* Year Segmented Pills + Extended 1950..2050 Picker */}
          <div className="flex shrink-0 flex-col gap-2 md:items-end">
            <div
              role="group"
              aria-label="열람 연도 빠른 선택"
              className="inline-flex w-full items-center justify-between gap-1 rounded-2xl p-1 sm:w-auto"
              style={{
                backgroundColor: 'var(--surface-1)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {segmentedYears.map((yr) => {
                const active = targetYear === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setTargetYear(yr)}
                    aria-pressed={active}
                    className="min-h-[34px] flex-1 rounded-xl px-2.5 py-1 text-xs font-bold transition-all sm:flex-initial sm:px-3"
                    style={{
                      backgroundColor: active
                        ? 'var(--accent-gold)'
                        : 'transparent',
                      color: active
                        ? 'var(--bg-canvas)'
                        : 'var(--text-secondary)',
                    }}
                  >
                    {yr}년
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 text-xs sm:justify-end">
              <span style={{ color: 'var(--text-muted)' }}>
                다른 연도 (1950–2050)
              </span>
              <select
                aria-label="열람 연도 선택"
                value={targetYear}
                onChange={(e) => setTargetYear(clampTargetYear(Number(e.target.value)))}
                className="min-h-[32px] rounded-xl px-2.5 py-1 text-xs font-semibold outline-none"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Active Profile Quick Summary Pill */}
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5"
          style={{
            backgroundColor: 'var(--surface-1)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span
              className="inline-flex items-center gap-1.5 font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              <UserRound
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--accent-gold)' }}
              />
              <span className="truncate max-w-[140px]">
                {activeProfile.name || '익명'}
              </span>
              <span
                className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  color: 'var(--text-secondary)',
                }}
              >
                {activeProfile.gender === 'female' ? '여성' : '남성'}
              </span>
            </span>

            <span
              className="inline-flex items-center gap-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              {activeProfile.calendarType === 'lunar' ? '음력' : '양력'}{' '}
              {activeProfile.year}.{pad2(activeProfile.month)}.
              {pad2(activeProfile.day)}
              {activeProfile.calendarType === 'lunar' && activeProfile.isLeapMonth
                ? ' (윤달)'
                : ''}
            </span>

            <span
              className="inline-flex items-center gap-1"
              style={{ color: 'var(--text-muted)' }}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              {birthTimeLabel}
            </span>

            <span
              className="inline-flex items-center gap-1"
              style={{ color: 'var(--text-muted)' }}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {resolvedPlace.label} · {formatLongitudeKo(resolvedPlace.longitude)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setEditorOpen((prev) => !prev)}
            aria-expanded={editorOpen}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: editorOpen
                ? 'var(--accent-gold-soft)'
                : 'var(--surface-2)',
              border: '1px solid var(--border-subtle)',
              color: editorOpen
                ? 'var(--accent-gold)'
                : 'var(--text-primary)',
            }}
          >
            <span>{editorOpen ? '편집 닫기' : '정보 빠른 수정'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                editorOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* Collapsible Inline Profile Editor */}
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
                className="mt-3 space-y-3 rounded-2xl p-3.5 sm:p-4"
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
                      className="w-full min-h-[38px] rounded-xl px-3 text-sm outline-none"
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
                      {(['female', 'male'] as const).map((g) => (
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
                                ? 'var(--bg-canvas)'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {g === 'female' ? '여성' : '남성'}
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
                                ? 'var(--bg-canvas)'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {c === 'solar' ? '양력' : '음력'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  <label className="block space-y-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      출생 연도
                    </span>
                    <input
                      type="number"
                      min={1900}
                      max={2100}
                      value={draftYear}
                      onChange={(e) => setDraftYear(Number(e.target.value))}
                      className="w-full min-h-[38px] rounded-xl px-2.5 text-sm outline-none"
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
                      className="w-full min-h-[38px] rounded-xl px-2.5 text-sm outline-none"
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
                      className="w-full min-h-[38px] rounded-xl px-2.5 text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="col-span-2 block space-y-1 sm:col-span-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      출생 시각
                    </span>
                    <input
                      type="time"
                      disabled={draftUnknownTime}
                      value={`${pad2(draftHour)}:${pad2(draftMinute)}`}
                      onChange={(e) => {
                        const [hh, mm] = e.target.value.split(':').map(Number);
                        if (Number.isFinite(hh) && Number.isFinite(mm)) {
                          setDraftHour(hh);
                          setDraftMinute(mm);
                        }
                      }}
                      className="w-full min-h-[38px] rounded-xl px-2.5 text-sm outline-none disabled:opacity-50"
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
                      className="w-full min-h-[38px] rounded-xl px-2.5 text-xs font-semibold transition-colors"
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
                      윤달 출생 여부
                    </label>
                  ) : (
                    <span
                      className="text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      생년월일 변경 시 정통사주 프로필에도 즉시 반영됩니다
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="min-h-[36px] rounded-xl px-3 text-xs font-semibold"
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
                        color: 'var(--bg-canvas)',
                      }}
                    >
                      적용하기
                    </button>
                  </div>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </header>

      {/* =====================================================================
          2. Monumental Apple-Editorial Gwae Hero Card
         ===================================================================== */}
      <article
        className="relative min-w-0 overflow-hidden p-5 sm:p-7"
        style={{
          backgroundColor: 'var(--surface-glass)',
          backdropFilter: 'blur(var(--glass-blur, 16px))',
          WebkitBackdropFilter: 'blur(var(--glass-blur, 16px))',
          border: '1px solid color-mix(in srgb, var(--accent-gold) 30%, var(--border-subtle))',
          borderRadius: 'var(--radius-card)',
        }}
      >
        {/* Subtle decorative trigram watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 -right-4 select-none text-[120px] leading-none opacity-[0.06] sm:text-[160px]"
          style={{ color: 'var(--accent-gold)' }}
        >
          {result.upperInfo.trigramSymbol}
        </div>

        <div className="relative space-y-5">
          {/* Top badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-mono-spec inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  border: '1px solid color-mix(in srgb, var(--accent-gold) 45%, transparent)',
                  color: 'var(--accent-gold)',
                }}
              >
                <span aria-hidden="true">{result.upperInfo.trigramSymbol}</span>
                <span>제 {result.gwaeCode}괘</span>
              </span>
              <span
                className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                상{result.upper}({result.upperInfo.nature}) · 중{result.middle}(
                {result.middleInfo.nameKo}) · 하{result.lower}(
                {result.lowerInfo.nameKo})
              </span>
            </div>

            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor: `color-mix(in srgb, ${gradeColor} 16%, transparent)`,
                border: `1px solid color-mix(in srgb, ${gradeColor} 42%, transparent)`,
                color: gradeColor,
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {result.grade} · {getGradeSubtitle(result.grade)}
            </span>
          </div>

          {/* Gwae Title & Overall Score */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-7 space-y-1">
              <div
                className="font-serif-kr text-sm font-medium tracking-[0.18em]"
                style={{ color: 'var(--accent-gold)' }}
              >
                {result.gwaeNameHanja}
              </div>
              <h2
                className="font-serif-kr text-3xl font-bold tracking-tight sm:text-4xl"
                style={{ color: 'var(--text-primary)' }}
              >
                {result.gwaeNameKo}
              </h2>
            </div>

            <div className="sm:col-span-5 space-y-1.5">
              <div className="flex items-baseline justify-between text-xs">
                <span
                  className="font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {targetYear}년 총운 지수
                </span>
                <span
                  className="font-mono-spec text-base font-bold"
                  style={{ color: gradeColor }}
                >
                  {result.overallScore}점
                  <span
                    className="ml-0.5 text-[11px] font-normal"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    / 100
                  </span>
                </span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--surface-2)' }}
              >
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${result.overallScore}%` }}
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                  className="h-full rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${gradeColor}, var(--accent-gold))`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* 4-Line Classical Stanza in Serene Noto Serif KR Box */}
          <div
            className="rounded-2xl p-4 sm:p-5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div
              className="mb-3 flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              <span>토정비결 원문 사언시 (四言詩)</span>
              <span className="font-serif-kr" style={{ color: 'var(--accent-gold)' }}>
                {result.upperInfo.nameKo} · {result.middleInfo.hanja} · {result.lowerInfo.hanja}
              </span>
            </div>

            <ol className="space-y-2.5">
              {result.poeticVerses.map((line, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm leading-relaxed sm:text-[15px]"
                >
                  <span
                    className="font-serif-kr mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className="font-serif-kr break-keep font-medium"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {line}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {/* Plain Korean Expert Interpretation */}
          <p
            className="text-sm leading-relaxed break-keep sm:text-[15px]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {result.plainSummary}
          </p>

          {/* Collapsible Formula Transparency Breakdown */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setFormulaOpen((v) => !v)}
              aria-expanded={formulaOpen}
              className="inline-flex min-h-[36px] items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: 'var(--surface-1)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <span>이지함 정통 산출 공식 보기 (상괘·중괘·하괘)</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  formulaOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {formulaOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.24 }}
                  className="overflow-hidden"
                >
                  <div
                    className="mt-3 space-y-3 rounded-2xl p-4"
                    style={{
                      backgroundColor: 'var(--surface-1)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div
                      className="flex flex-wrap gap-2 text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span
                        className="rounded-lg px-2 py-1"
                        style={{ backgroundColor: 'var(--bg-elevated)' }}
                      >
                        기준 생일: {result.formulaBreakdown.birthSolarStr} /{' '}
                        {result.formulaBreakdown.lunarBirthStr}
                      </span>
                      <span
                        className="rounded-lg px-2 py-1"
                        style={{ backgroundColor: 'var(--bg-elevated)' }}
                      >
                        {result.formulaBreakdown.targetYear}년 한국 나이:{' '}
                        {result.formulaBreakdown.koreanAge}세
                      </span>
                      <span
                        className="rounded-lg px-2 py-1"
                        style={{ backgroundColor: 'var(--bg-elevated)' }}
                      >
                        {result.formulaBreakdown.targetYear}년 음력{' '}
                        {result.formulaBreakdown.lunarMonth}월 일수:{' '}
                        {result.formulaBreakdown.targetMonthDays}일
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <div
                        className="rounded-xl p-3 space-y-1"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div
                          className="text-xs font-bold"
                          style={{ color: 'var(--accent-gold)' }}
                        >
                          상괘 {result.upper} · {result.upperInfo.nameKo}(
                          {result.upperInfo.hanja})
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          태세 {result.formulaBreakdown.taeseGapja} · 태세수{' '}
                          {result.formulaBreakdown.taeseNumber}
                        </div>
                        <div
                          className="font-mono-spec text-[11px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {result.formulaBreakdown.upperFormula}
                        </div>
                        <p
                          className="pt-1 text-[11px] leading-snug break-keep"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {result.upperInfo.coreMeaning}
                        </p>
                      </div>

                      <div
                        className="rounded-xl p-3 space-y-1"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div
                          className="text-xs font-bold"
                          style={{ color: 'var(--accent-gold)' }}
                        >
                          중괘 {result.middle} · {result.middleInfo.nameKo}(
                          {result.middleInfo.hanja})
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          월건 {result.formulaBreakdown.wolgeonGapja} · 월건수{' '}
                          {result.formulaBreakdown.wolgeonNumber}
                        </div>
                        <div
                          className="font-mono-spec text-[11px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {result.formulaBreakdown.middleFormula}
                        </div>
                        <p
                          className="pt-1 text-[11px] leading-snug break-keep"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {result.middleInfo.coreMeaning}
                        </p>
                      </div>

                      <div
                        className="rounded-xl p-3 space-y-1"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div
                          className="text-xs font-bold"
                          style={{ color: 'var(--accent-gold)' }}
                        >
                          하괘 {result.lower} · {result.lowerInfo.nameKo}(
                          {result.lowerInfo.hanja})
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          일진 {result.formulaBreakdown.iljinGapja} · 일진수{' '}
                          {result.formulaBreakdown.iljinNumber}
                        </div>
                        <div
                          className="font-mono-spec text-[11px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {result.formulaBreakdown.lowerFormula}
                        </div>
                        <p
                          className="pt-1 text-[11px] leading-snug break-keep"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {result.lowerInfo.coreMeaning}
                        </p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </article>

      {/* =====================================================================
          3. 5-Domain Fortune Grid
         ===================================================================== */}
      <section aria-label="5대 영역 운세 분석" className="min-w-0 space-y-3">
        <div className="flex items-baseline justify-between px-1">
          <h3
            className="font-serif-kr text-base font-bold sm:text-lg"
            style={{ color: 'var(--text-primary)' }}
          >
            {targetYear}년 5대 영역 운세
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            재물 · 성취 · 대인 · 건강 · 귀인
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {result.domains.map((domain, idx) => {
            const Icon = getDomainIcon(domain.label);
            const domainColor =
              domain.score >= 82
                ? 'var(--accent-gold)'
                : domain.score >= 70
                  ? 'var(--color-wood)'
                  : domain.score >= 58
                    ? 'var(--color-water)'
                    : 'var(--color-fire)';
            const isFullSpan = idx === result.domains.length - 1;

            return (
              <div
                key={domain.label}
                className={`min-w-0 p-4 ${isFullSpan ? 'sm:col-span-2' : ''}`}
                style={{
                  backgroundColor: 'var(--surface-glass)',
                  backdropFilter: 'blur(var(--glass-blur, 16px))',
                  WebkitBackdropFilter: 'blur(var(--glass-blur, 16px))',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-card)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${domainColor} 15%, transparent)`,
                        color: domainColor,
                      }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span
                      className="text-sm font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {domain.label}
                    </span>
                  </div>

                  <span
                    className="font-mono-spec text-xs font-bold"
                    style={{ color: domainColor }}
                  >
                    {domain.score}점
                  </span>
                </div>

                <div
                  className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--surface-2)' }}
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${domain.score}%` }}
                    transition={{ duration: 0.45, delay: idx * 0.04 }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: domainColor }}
                  />
                </div>

                <p
                  className="mt-2.5 text-xs leading-relaxed break-keep sm:text-[13px]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {domain.advice}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          4. Interactive 12-Month Lunar Calendar & Fortune Wave
         ===================================================================== */}
      <section
        aria-label="음력 12개월 월운 흐름"
        className="min-w-0 p-4 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--surface-glass)',
          backdropFilter: 'blur(var(--glass-blur, 16px))',
          WebkitBackdropFilter: 'blur(var(--glass-blur, 16px))',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3
              className="font-serif-kr text-base font-bold sm:text-lg"
              style={{ color: 'var(--text-primary)' }}
            >
              음력 1월~12월 월별 흐름
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              원하는 달을 눌러 월운 시구와 실전 조언을 확인하세요
            </p>
          </div>
          {targetYear === currentLunar.year && (
            <span
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                color: 'var(--accent-gold)',
              }}
            >
              현재 음력 {currentLunar.month}월 {currentLunar.day}일
            </span>
          )}
        </div>

        {/* 12-Month Fortune Wave Bars */}
        <div
          className="grid grid-cols-12 items-end gap-1 rounded-2xl p-3 pt-4"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {result.months.map((m) => {
            const isSelected = m.month === activeMonthItem.month;
            const barColor = getGradeColorVar(m.grade);
            const heightPct = Math.max(20, Math.min(100, m.score));

            return (
              <button
                key={m.month}
                type="button"
                onClick={() => setSelectedMonth(m.month)}
                aria-label={`음력 ${m.month}월 ${m.score}점 선택`}
                aria-pressed={isSelected}
                className="group flex flex-col items-center gap-1.5 focus:outline-none"
              >
                <div className="flex h-16 w-full items-end justify-center">
                  <div
                    className="w-full max-w-[18px] rounded-t-md transition-all"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: isSelected
                        ? barColor
                        : `color-mix(in srgb, ${barColor} 45%, var(--surface-2))`,
                      boxShadow: isSelected
                        ? `0 0 12px color-mix(in srgb, ${barColor} 45%, transparent)`
                        : 'none',
                    }}
                  />
                </div>
                <span
                  className="font-mono-spec text-[10px] font-bold"
                  style={{
                    color: isSelected
                      ? 'var(--text-primary)'
                      : 'var(--text-muted)',
                  }}
                >
                  {m.month}
                </span>
              </button>
            );
          })}
        </div>

        {/* Clickable 12-Month Lunar Tiles */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {result.months.map((m) => {
            const isSelected = m.month === activeMonthItem.month;
            const isCurrentLunarMonth =
              targetYear === currentLunar.year && m.month === currentLunar.month;
            const mColor = getGradeColorVar(m.grade);

            return (
              <button
                key={m.month}
                type="button"
                onClick={() => setSelectedMonth(m.month)}
                aria-pressed={isSelected}
                className="min-w-0 rounded-2xl p-2.5 text-left transition-all"
                style={{
                  backgroundColor: isSelected
                    ? 'var(--surface-2)'
                    : 'var(--surface-1)',
                  border: isSelected
                    ? `1.5px solid ${mColor}`
                    : isCurrentLunarMonth
                      ? '1px solid color-mix(in srgb, var(--accent-gold) 45%, transparent)'
                      : '1px solid var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="text-xs font-bold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    음력 {m.month}월
                  </span>
                  {isCurrentLunarMonth && (
                    <span
                      className="rounded px-1 py-0.5 text-[9px] font-bold"
                      style={{
                        backgroundColor: 'var(--accent-gold-soft)',
                        color: 'var(--accent-gold)',
                      }}
                    >
                      이달
                    </span>
                  )}
                </div>

                <div className="mt-1 flex items-baseline justify-between gap-1">
                  <span
                    className="font-mono-spec text-xs font-bold"
                    style={{ color: mColor }}
                  >
                    {m.score}점
                  </span>
                  <span
                    className="text-[10px] font-semibold"
                    style={{ color: mColor }}
                  >
                    {m.grade}
                  </span>
                </div>

                <div
                  className="mt-1 truncate text-[10px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {m.keyword}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Month Detail Card */}
        <div
          className="rounded-2xl p-4 space-y-2.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-serif-kr text-base font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                음력 {activeMonthItem.month}월 · {activeMonthItem.keyword}
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: `color-mix(in srgb, ${getGradeColorVar(
                    activeMonthItem.grade
                  )} 15%, transparent)`,
                  color: getGradeColorVar(activeMonthItem.grade),
                }}
              >
                {activeMonthItem.grade} · {activeMonthItem.score}점
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="이전 음력 달"
                onClick={() =>
                  setSelectedMonth((prev) => (prev <= 1 ? 12 : prev - 1))
                }
                className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="다음 음력 달"
                onClick={() =>
                  setSelectedMonth((prev) => (prev >= 12 ? 1 : prev + 1))
                }
                className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <p
            className="font-serif-kr text-sm leading-relaxed break-keep"
            style={{ color: 'var(--text-primary)' }}
          >
            “{activeMonthItem.poemLine}”
          </p>
          <p
            className="text-xs leading-relaxed break-keep sm:text-[13px]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {activeMonthItem.advice}
          </p>
        </div>
      </section>

      {/* =====================================================================
          5. Lucky Prescription Card + Action Bar
         ===================================================================== */}
      <section
        aria-label="개운 처방 및 공유"
        className="min-w-0 p-4 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--surface-glass)',
          backdropFilter: 'blur(var(--glass-blur, 16px))',
          WebkitBackdropFilter: 'blur(var(--glass-blur, 16px))',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                color: 'var(--accent-gold)',
              }}
            >
              <Compass className="h-4 w-4" />
            </span>
            <h3
              className="font-serif-kr text-base font-bold sm:text-lg"
              style={{ color: 'var(--text-primary)' }}
            >
              올해의 개운 처방전
            </h3>
          </div>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            幸運處方
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div
            className="rounded-2xl p-3 space-y-1"
            style={{
              backgroundColor: 'var(--surface-1)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              보완 오행
            </div>
            <div
              className="text-sm font-bold"
              style={{ color: elMeta.colorToken }}
            >
              {result.luckyPrescription.element}
            </div>
          </div>

          <div
            className="rounded-2xl p-3 space-y-1"
            style={{
              backgroundColor: 'var(--surface-1)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              길한 방위
            </div>
            <div
              className="text-sm font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              {result.luckyPrescription.direction}
            </div>
          </div>

          <div
            className="rounded-2xl p-3 space-y-1"
            style={{
              backgroundColor: 'var(--surface-1)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              행운 컬러
            </div>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 rounded-full border"
                style={{
                  backgroundColor: result.luckyPrescription.colorHex,
                  borderColor: 'var(--border-strong)',
                }}
              />
              <span
                className="text-sm font-bold truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {result.luckyPrescription.color}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div
            className="rounded-2xl p-3.5 space-y-1"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div
              className="text-xs font-bold"
              style={{ color: 'var(--color-wood)' }}
            >
              추천 실천 힌트
            </div>
            <p
              className="text-xs leading-relaxed break-keep sm:text-[13px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {result.luckyPrescription.actionHint}
            </p>
          </div>

          <div
            className="rounded-2xl p-3.5 space-y-1"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div
              className="text-xs font-bold"
              style={{ color: 'var(--color-fire)' }}
            >
              조심할 포인트
            </div>
            <p
              className="text-xs leading-relaxed break-keep sm:text-[13px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {result.luckyPrescription.cautionHint}
            </p>
          </div>
        </div>

        {/* Action Bar */}
        <div
          className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition-transform active:scale-[0.99] sm:w-auto sm:text-sm"
            style={{
              backgroundColor: 'var(--accent-gold)',
              color: 'var(--bg-canvas)',
            }}
          >
            {copiedLink ? (
              <Check className="h-4 w-4 shrink-0" />
            ) : (
              <Share2 className="h-4 w-4 shrink-0" />
            )}
            <span>무료 토정비결 결과 링크 복사</span>
          </button>

          {onSwitchMode && (
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <button
                type="button"
                onClick={() => onSwitchMode('saju')}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <span>정통사주</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onSwitchMode('iching')}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <span>주역점</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>
    </section>
  );
}

export default TojeongView;
