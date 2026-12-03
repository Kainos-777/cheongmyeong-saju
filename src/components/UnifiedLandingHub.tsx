import { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  FastForward,
  History,
  Sparkles,
} from 'lucide-react';
import { useMediaAudio } from '../audio/mediaAudioEngine';
import { KineticTypography } from '../motion';
import { SeohwaPortrait } from '../story/SeohwaVisuals';
import voiceLines from '../story/voiceLines.json';
import type { AppMode } from './AppHeader';

export interface UnifiedLandingHubProps {
  onStartSajuStory: () => void;
  onSkipToSajuInput: () => void;
  onSelectMode: (mode: AppMode) => void;
  onResumeSaved?: () => void;
  savedProfileName?: string;
}

const TRUST_PILLS = [
  '100% 무료',
  '로그인 없음',
  '정통 사주 · 만세력 · 토정144 · 주역64',
  '모바일 · PC 최적화',
] as const;

interface DisciplineCardSpec {
  mode: AppMode;
  eyebrow: string;
  title: string;
  hanja: string;
  description: string;
  tags: readonly string[];
  ctaLabel: string;
  Icon: typeof Compass;
}

const DISCIPLINE_CARDS: ReadonlyArray<DisciplineCardSpec> = [
  {
    mode: 'saju',
    eyebrow: '01 · 천문 명리',
    title: '정통사주',
    hanja: '四柱推命',
    description:
      '60갑자·납음오행·공망·조후·대운·궁합까지 태어난 순간의 하늘을 정밀하게 풀어냅니다.',
    tags: ['60갑자', '납음·공망', '대운·궁합'],
    ctaLabel: '사주 펼치기',
    Icon: Sparkles,
  },
  {
    mode: 'manseryeok',
    eyebrow: '02 · 60갑자 일진',
    title: '만세력',
    hanja: '萬歲曆',
    description:
      '원국·대운·세운·월운 연동표와 24절기 입절, 일진·손없는날·12시진 택일 달력을 한눈에 조회합니다.',
    tags: ['원국·대운표', '일진·택일', '24절기·변환'],
    ctaLabel: '만세력 열기',
    Icon: Calendar,
  },
  {
    mode: 'tojeong',
    eyebrow: '03 · 한 해의 비결',
    title: '토정비결',
    hanja: '土亭秘訣',
    description:
      '이지함 선생 정통 144괘와 음력 12달 월운으로 한 해의 길흉과 귀인의 시기를 살핍니다.',
    tags: ['정통 144괘', '음력 12달', '개운 처방'],
    ctaLabel: '토정비결 보기',
    Icon: BookOpen,
  },
  {
    mode: 'iching',
    eyebrow: '04 · 변화의 지혜',
    title: '주역점',
    hanja: '周易占',
    description:
      '문왕 64괘·3엽전 6효·매화역수 고민 점단으로 지금 망설이는 선택의 결을 비춥니다.',
    tags: ['문왕 64괘', '3엽전 6효', '매화역수'],
    ctaLabel: '괘상 점치기',
    Icon: Compass,
  },
];

export function UnifiedLandingHub({
  onStartSajuStory,
  onSkipToSajuInput,
  onSelectMode,
  onResumeSaved,
  savedProfileName,
}: UnifiedLandingHubProps) {
  const {
    isSpeaking,
    enableExperienceAudio,
    speakClipOrText,
    stopVoice,
    playTap,
    playChime,
  } = useMediaAudio();

  useEffect(() => {
    return () => {
      stopVoice();
    };
  }, [stopVoice]);

  const handleToggleTeaseVoice = () => {
    if (isSpeaking) {
      stopVoice();
      return;
    }
    speakClipOrText({
      voiceKey: 'landing-tease',
      text: voiceLines['landing-tease'],
      force: true,
    });
  };

  return (
    <section
      aria-label="청명각 통합 오프닝"
      className="mx-auto flex min-h-[calc(100dvh-96px)] w-full max-w-6xl flex-col items-center justify-center px-4 py-7 text-center sm:px-6 sm:py-10"
    >
      {/* Photorealistic Living Portrait with theme-adaptive lunar cameo backdrop */}
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-3 rounded-full transition-opacity duration-300"
          style={{ background: 'var(--portrait-backdrop)' }}
        />
        <SeohwaPortrait
          expression="mystic"
          size="hero"
          dominantElement="earth"
          isSpeaking={isSpeaking}
        />
      </div>

      {/* Trust Pills & Apple Keynote Editorial Typography */}
      <div className="mt-3 w-full max-w-2xl space-y-3.5">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {TRUST_PILLS.map((pill) => (
            <span
              key={pill}
              className="rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-tight"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor:
                  'color-mix(in srgb, var(--accent-gold) 32%, transparent)',
                color: 'var(--accent-gold)',
              }}
            >
              {pill}
            </span>
          ))}
        </div>

        <KineticTypography
          text="내 운명의 네 가지 거울, 청명각"
          as="h1"
          mode="word"
          highlightWords={['청명각']}
          highlightClassName="underline decoration-[var(--accent-gold)] decoration-2 underline-offset-[6px]"
          className="font-serif-kr text-[1.625rem] font-bold leading-snug tracking-tight sm:text-4xl"
        />

        <p
          className="mx-auto max-w-xl text-sm leading-relaxed sm:text-[15px]"
          style={{ color: 'var(--text-secondary)' }}
        >
          복채도 회원가입도 필요 없습니다. 월하 여도사{' '}
          <strong className="font-semibold" style={{ color: 'var(--accent-gold)' }}>
            서화(瑞花)
          </strong>
          가{' '}
          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
            정통사주 · 만세력 · 토정비결 · 주역점
          </span>
          의 네 가지 고전 명리로 당신의 기질과 오늘의 흐름을 맑게 비춰드립니다.
        </p>

        {/* Subtle Voice Experience Preview */}
        <div className="flex justify-center pt-0.5">
          <button
            type="button"
            onClick={handleToggleTeaseVoice}
            aria-label="서화 오프닝 보이스 미리 듣기"
            aria-pressed={isSpeaking}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors hover:opacity-95"
            style={{
              backgroundColor: isSpeaking
                ? 'var(--accent-gold-soft)'
                : 'var(--surface-1)',
              borderColor: isSpeaking
                ? 'color-mix(in srgb, var(--accent-gold) 52%, transparent)'
                : 'var(--border-subtle)',
              color: isSpeaking
                ? 'var(--accent-gold)'
                : 'var(--text-secondary)',
            }}
          >
            <span>🎵 국악 BGM · 🎙️ 서화 보이스 지원</span>
            <span
              className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                color: 'var(--accent-gold)',
              }}
            >
              {isSpeaking ? '⏹ 멈춤' : '미리듣기'}
            </span>
          </button>
        </div>
      </div>

      {/* Primary & Secondary CTAs */}
      <div className="mt-6 flex w-full max-w-md flex-col items-center gap-2.5">
        <motion.button
          type="button"
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            stopVoice();
            enableExperienceAudio();
            playChime();
            onStartSajuStory();
          }}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold transition-opacity hover:opacity-95 sm:text-base"
          style={{
            backgroundColor: 'var(--accent-gold)',
            color: 'var(--accent-gold-ink, #06070b)',
            boxShadow:
              '0 12px 30px color-mix(in srgb, var(--accent-gold) 28%, transparent)',
          }}
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>서화의 방으로 들어가기</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </motion.button>

        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              stopVoice();
              playTap();
              onSkipToSajuInput();
            }}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--surface-1)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <FastForward className="h-3.5 w-3.5 shrink-0" />
            <span>이야기 건너뛰고 바로 사주 보기</span>
          </button>

          {onResumeSaved && savedProfileName && (
            <button
              type="button"
              onClick={() => {
                stopVoice();
                playTap();
                onResumeSaved();
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors hover:opacity-90"
              style={{
                backgroundColor: 'var(--surface-1)',
                borderColor:
                  'color-mix(in srgb, var(--accent-gold) 40%, transparent)',
                color: 'var(--accent-gold)',
              }}
            >
              <History className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate max-w-[160px]">
                {savedProfileName} 다시 보기
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Apple Bento 4-Card Discipline Selector Grid */}
      <div
        className="mt-9 grid w-full grid-cols-1 gap-3.5 text-left sm:grid-cols-2 lg:grid-cols-4 sm:gap-4"
        role="region"
        aria-label="청명각 네 가지 명리 거울"
      >
        {DISCIPLINE_CARDS.map((card, index) => {
          const Icon = card.Icon;
          return (
            <motion.button
              key={card.mode}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                type: 'spring',
                stiffness: 260,
                damping: 26,
                delay: 0.06 * index,
              }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => {
                stopVoice();
                playTap();
                onSelectMode(card.mode);
              }}
              className="apple-card group flex min-w-0 flex-col justify-between p-5 text-left"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="tabular-nums text-[11px] font-semibold tracking-wider uppercase"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    {card.eyebrow}
                  </span>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-transform duration-200 group-hover:scale-105"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      borderColor:
                        'color-mix(in srgb, var(--accent-gold) 30%, transparent)',
                      color: 'var(--accent-gold)',
                    }}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                </div>

                <div>
                  <h2 className="flex items-baseline gap-2 font-serif-kr text-lg font-bold tracking-tight">
                    <span style={{ color: 'var(--text-primary)' }}>
                      {card.title}
                    </span>
                    <span
                      className="text-xs font-medium"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {card.hanja}
                    </span>
                  </h2>
                  <p
                    className="mt-1.5 text-[13px] leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {card.description}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {card.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div
                  className="flex items-center justify-between border-t pt-3 text-xs font-semibold"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-gold)',
                  }}
                >
                  <span>{card.ctaLabel}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}

export default UnifiedLandingHub;
