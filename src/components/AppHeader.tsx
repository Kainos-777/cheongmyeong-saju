import { motion } from 'framer-motion';
import { Moon, RotateCcw, Sun } from 'lucide-react';

export type AppMode = 'saju' | 'manseryeok' | 'tojeong' | 'iching';
export type UiTheme = 'obsidian' | 'hanji';

export interface AppHeaderProps {
  mode: AppMode;
  onChangeMode: (mode: AppMode) => void;
  onGoHome: () => void;
  showNewReadingBtn?: boolean;
  onNewReading?: () => void;
  theme: UiTheme;
  onToggleTheme: () => void;
  bgmEnabled: boolean;
  voiceEnabled: boolean;
  isSpeaking: boolean;
  onToggleBgm: () => void;
  onToggleVoice: () => void;
}

const MODE_ITEMS: ReadonlyArray<{
  id: AppMode;
  label: string;
  hanja: string;
}> = [
  { id: 'saju', label: '정통사주', hanja: '四柱' },
  { id: 'manseryeok', label: '만세력', hanja: '萬歲' },
  { id: 'tojeong', label: '토정비결', hanja: '土亭' },
  { id: 'iching', label: '주역점', hanja: '周易' },
];

const MODE_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

export function AppHeader({
  mode,
  onChangeMode,
  onGoHome,
  showNewReadingBtn = false,
  onNewReading,
  theme,
  onToggleTheme,
  bgmEnabled,
  voiceEnabled,
  isSpeaking,
  onToggleBgm,
  onToggleVoice,
}: AppHeaderProps) {
  const isHanji = theme === 'hanji';

  return (
    <header
      className="sticky top-0 z-40 w-full border-b transition-colors duration-300"
      style={{
        backgroundColor: 'var(--header-glass)',
        backdropFilter: 'blur(var(--glass-blur, 18px)) saturate(180%)',
        WebkitBackdropFilter: 'blur(var(--glass-blur, 18px)) saturate(180%)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Top Bar Row */}
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-5">
        {/* Brand Button */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-1 py-1 text-left transition-opacity hover:opacity-90 sm:gap-2 sm:px-2"
          aria-label="청명각 홈으로"
        >
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border sm:h-8 sm:w-8"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor:
                'color-mix(in srgb, var(--accent-gold) 38%, transparent)',
              color: 'var(--accent-gold)',
            }}
            aria-hidden="true"
          >
            <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </span>
          <span className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span
              className="font-serif-kr text-sm font-bold tracking-tight sm:text-base"
              style={{ color: 'var(--text-primary)' }}
            >
              청명각
            </span>
            <span
              className="hidden font-serif-kr text-xs font-medium sm:inline"
              style={{ color: 'var(--accent-gold)' }}
            >
              淸明閣
            </span>
          </span>
        </button>

        {/* Desktop Inline 3-Mode Spring Segmented Pill */}
        <nav
          aria-label="명리·점술 분야 선택"
          className="hidden md:grid grid-cols-4 items-center rounded-full border p-1"
          style={{
            backgroundColor: 'var(--surface-1)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {MODE_ITEMS.map((item) => {
            const isActive = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeMode(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className="relative flex min-h-[34px] items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors"
                style={{
                  color: isActive
                    ? 'var(--text-primary)'
                    : 'var(--text-secondary)',
                }}
              >
                {isActive && (
                  <motion.span
                    layoutId="header-mode-pill"
                    transition={MODE_SPRING}
                    className="absolute inset-0 rounded-full"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      border:
                        '1px solid color-mix(in srgb, var(--accent-gold) 44%, transparent)',
                    }}
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-1.5">
          {showNewReadingBtn && onNewReading && (
            <button
              type="button"
              onClick={onNewReading}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors hover:opacity-90 sm:min-h-[38px] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
              style={{
                backgroundColor: 'var(--surface-1)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <RotateCcw className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>새 사주</span>
            </button>
          )}

          {/* Theme Toggle Switch (Obsidian / Hanji) */}
          <button
            type="button"
            role="switch"
            aria-checked={isHanji}
            aria-label="테마 전환"
            title={isHanji ? '야간(옵시디언) 테마로 전환' : '한지(라이트) 테마로 전환'}
            onClick={onToggleTheme}
            className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors hover:opacity-90 sm:min-h-[38px] sm:px-2.5 sm:py-1.5 sm:text-xs"
            style={{
              backgroundColor: isHanji
                ? 'var(--accent-gold-soft)'
                : 'var(--surface-1)',
              borderColor: isHanji
                ? 'color-mix(in srgb, var(--accent-gold) 44%, transparent)'
                : 'var(--border-subtle)',
              color: isHanji ? 'var(--accent-gold)' : 'var(--text-secondary)',
            }}
          >
            {isHanji ? (
              <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">
              {isHanji ? '한지' : '야간'}
            </span>
          </button>

          {/* BGM Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={bgmEnabled}
            aria-label="배경음악 토글"
            onClick={onToggleBgm}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors sm:min-h-[38px] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
            style={{
              backgroundColor: bgmEnabled
                ? 'var(--accent-gold-soft)'
                : 'var(--surface-1)',
              borderColor: bgmEnabled
                ? 'color-mix(in srgb, var(--accent-gold) 48%, transparent)'
                : 'var(--border-subtle)',
              color: bgmEnabled
                ? 'var(--accent-gold)'
                : 'var(--text-secondary)',
            }}
          >
            <span aria-hidden="true">🎵</span>
            <span className="sm:hidden">BGM</span>
            <span className="hidden sm:inline">배경음악</span>
          </button>

          {/* Voice Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={voiceEnabled}
            aria-label="서화 목소리 토글"
            onClick={onToggleVoice}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors sm:min-h-[38px] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
            style={{
              backgroundColor: voiceEnabled
                ? 'var(--accent-gold-soft)'
                : 'var(--surface-1)',
              borderColor: voiceEnabled
                ? 'color-mix(in srgb, var(--accent-gold) 48%, transparent)'
                : 'var(--border-subtle)',
              color: voiceEnabled
                ? 'var(--accent-gold)'
                : 'var(--text-secondary)',
            }}
          >
            <span aria-hidden="true">🎙️</span>
            <span>보이스</span>
            {isSpeaking && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full animate-pulse"
                style={{ backgroundColor: 'var(--accent-gold)' }}
              />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Compact 3-Mode Spring Pill Sub-Row */}
      <div className="px-3 pb-2 pt-0.5 md:hidden">
        <nav
          aria-label="모바일 분야 전환"
          className="mx-auto grid w-full max-w-md grid-cols-4 items-center rounded-full border p-1"
          style={{
            backgroundColor: 'var(--surface-1)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {MODE_ITEMS.map((item) => {
            const isActive = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeMode(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className="relative flex min-h-[34px] items-center justify-center rounded-full px-1.5 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors"
                style={{
                  color: isActive
                    ? 'var(--text-primary)'
                    : 'var(--text-secondary)',
                }}
              >
                {isActive && (
                  <motion.span
                    layoutId="header-mode-pill-mobile"
                    transition={MODE_SPRING}
                    className="absolute inset-0 rounded-full"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      border:
                        '1px solid color-mix(in srgb, var(--accent-gold) 44%, transparent)',
                    }}
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export default AppHeader;
