import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useMediaAudio } from './audio/mediaAudioEngine';
import { ExportShareModal } from './components';
import {
  AppHeader,
  type AppMode,
  type UiTheme,
} from './components/AppHeader';
import { ErrorBoundary } from './components/ErrorBoundary';
import { UnifiedLandingHub } from './components/UnifiedLandingHub';
import { decodeIChingShare, type IChingReading } from './engine/ichingEngine';
import { calculateSaju } from './engine/manseryeok';
import { decodeManseryeokShare } from './engine/manseryeokCalendar';
import { decodeTojeongShare } from './engine/tojeongEngine';
import {
  AmbientCosmosCanvas,
  DEFAULT_MOTION_SETTINGS,
  MotionProvider,
} from './motion';
import { safeStorageGet, safeStorageSet } from './security/sanitize';
import { SajuStoreProvider, useSajuStore } from './store/sajuStore';
import {
  ChapterResultStage,
  ConversationalInputStage,
  RitualLoadingStage,
  StoryIntroStage,
} from './story';
import type { BirthInput } from './types/saju';

const ManseryeokView = lazy(
  () => import('./components/manseryeok/ManseryeokView'),
);
const TojeongView = lazy(() => import('./components/tojeong/TojeongView'));
const IChingView = lazy(() => import('./components/iching/IChingView'));

const THEME_STORAGE_KEY = 'cheongmyeong:theme:v1';

function isUiTheme(value: unknown): value is UiTheme {
  return value === 'obsidian' || value === 'hanji';
}

interface InitialUrlState {
  mode: AppMode;
  manseryeokShare: BirthInput | null;
  tojeongShare: { input: BirthInput; targetYear: number } | null;
  ichingReading: IChingReading | null;
}

function readInitialUrlState(): InitialUrlState {
  if (typeof window === 'undefined') {
    return {
      mode: 'saju',
      manseryeokShare: null,
      tojeongShare: null,
      ichingReading: null,
    };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const mParam = params.get('m');
    const msParam = params.get('ms');
    const tjParam = params.get('tj');
    const icParam = params.get('ic');

    const manseryeokShare = msParam ? decodeManseryeokShare(msParam) : null;
    const tojeongShare = tjParam ? decodeTojeongShare(tjParam) : null;
    const ichingReading = icParam ? decodeIChingShare(icParam) : null;

    let mode: AppMode = 'saju';
    if (
      mParam === 'manseryeok' ||
      mParam === 'tojeong' ||
      mParam === 'iching' ||
      mParam === 'saju'
    ) {
      mode = mParam;
    } else if (manseryeokShare) {
      mode = 'manseryeok';
    } else if (tojeongShare) {
      mode = 'tojeong';
    } else if (ichingReading) {
      mode = 'iching';
    }

    return { mode, manseryeokShare, tojeongShare, ichingReading };
  } catch {
    return {
      mode: 'saju',
      manseryeokShare: null,
      tojeongShare: null,
      ichingReading: null,
    };
  }
}

function LazyViewFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto flex min-h-[56dvh] w-full max-w-4xl flex-col items-center justify-center gap-3 px-4 py-16 text-center"
    >
      <div
        className="h-9 w-9 animate-spin rounded-full border-2"
        style={{
          borderColor: 'color-mix(in srgb, var(--accent-gold) 65%, transparent)',
          borderTopColor: 'transparent',
        }}
        aria-hidden="true"
      />
      <p
        className="font-serif-kr text-sm font-medium"
        style={{ color: 'var(--text-secondary)' }}
      >
        {label}
      </p>
    </div>
  );
}

function CheongmyeongStoryShell() {
  const {
    profiles,
    activeProfile,
    sajuResult,
    personAId,
    personBId,
    compatibility,
    exportModalOpen,
    stage,
    chapter,
    focusTopic,
    isSharedView,
    hasUserSubmittedProfile,
    pillarOrder,
    setStage,
    setChapter,
    setFocusTopic,
    togglePillarOrder,
    startReading,
    claimOwnReading,
    saveProfile,
    setPersonAId,
    setPersonBId,
    saveCustomCompatibilityProfile,
    openExportModal,
    closeExportModal,
  } = useSajuStore();

  const {
    bgmEnabled,
    voiceEnabled,
    isSpeaking,
    toggleBgm,
    toggleVoice,
    stopVoice,
    playTap,
  } = useMediaAudio();

  const initialUrl = useMemo(() => readInitialUrlState(), []);
  const [mode, setMode] = useState<AppMode>(initialUrl.mode);
  const [theme, setTheme] = useState<UiTheme>(
    () => safeStorageGet<UiTheme>(THEME_STORAGE_KEY, isUiTheme) ?? 'obsidian',
  );
  const [manseryeokProfileOverride, setManseryeokProfileOverride] =
    useState<BirthInput | null>(() => initialUrl.manseryeokShare ?? null);
  const [tojeongProfileOverride, setTojeongProfileOverride] =
    useState<BirthInput | null>(() => initialUrl.tojeongShare?.input ?? null);

  useEffect(() => {
    safeStorageSet(THEME_STORAGE_KEY, theme);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute(
          'content',
          theme === 'hanji' ? '#f7f4ec' : '#06070b',
        );
      }
    }
  }, [theme]);

  const activeManseryeokProfile = manseryeokProfileOverride ?? activeProfile;
  const activeManseryeokSaju = useMemo(
    () =>
      manseryeokProfileOverride
        ? calculateSaju(manseryeokProfileOverride)
        : sajuResult,
    [manseryeokProfileOverride, sajuResult],
  );
  const activeTojeongProfile = tojeongProfileOverride ?? activeProfile;
  const initialTojeongYear = initialUrl.tojeongShare?.targetYear;
  const initialIChingReading = initialUrl.ichingReading;

  const handleManseryeokProfileUpdate = useCallback(
    (next: BirthInput) => {
      setManseryeokProfileOverride(null);
      setTojeongProfileOverride(null);
      saveProfile(next, 'create');
    },
    [saveProfile],
  );

  const handleTojeongProfileUpdate = useCallback(
    (next: BirthInput) => {
      setTojeongProfileOverride(next);
      setManseryeokProfileOverride(null);
      saveProfile(next, 'create');
    },
    [saveProfile],
  );

  const handleStartSajuReading = useCallback(
    (input: BirthInput) => {
      setManseryeokProfileOverride(null);
      setTojeongProfileOverride(null);
      startReading(input);
    },
    [startReading],
  );

  const handleDisciplineSwitchMode = useCallback(
    (next: AppMode) => {
      stopVoice();
      playTap();
      if (next === 'saju' && stage === 'landing') {
        if (hasUserSubmittedProfile) {
          setChapter(0);
          setStage('result');
        } else {
          setStage('input');
        }
      }
      setMode(next);
    },
    [stopVoice, playTap, stage, hasUserSubmittedProfile, setChapter, setStage],
  );

  return (
    <MotionProvider settings={DEFAULT_MOTION_SETTINGS}>
      <MotionConfig reducedMotion="user">
        <div
          className="relative min-h-dvh w-full overflow-x-clip"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--text-primary)',
          }}
        >
          <AmbientCosmosCanvas
            dominantElement={sajuResult.dominantElement}
            theme={theme}
          />

          <AppHeader
            mode={mode}
            onChangeMode={(nextMode) => {
              stopVoice();
              playTap();
              setMode(nextMode);
            }}
            onGoHome={() => {
              stopVoice();
              playTap();
              setMode('saju');
              setStage('landing');
            }}
            showNewReadingBtn={mode === 'saju' && stage === 'result'}
            onNewReading={() => {
              stopVoice();
              playTap();
              setStage('input');
            }}
            theme={theme}
            onToggleTheme={() => {
              playTap();
              setTheme((prev) => (prev === 'obsidian' ? 'hanji' : 'obsidian'));
            }}
            bgmEnabled={bgmEnabled}
            voiceEnabled={voiceEnabled}
            isSpeaking={isSpeaking}
            onToggleBgm={() => {
              toggleBgm();
            }}
            onToggleVoice={() => {
              toggleVoice();
            }}
          />

          <main className="relative z-10 w-full">
            <AnimatePresence mode="wait">
              {mode === 'saju' && stage === 'landing' && (
                <motion.div
                  key="stage-landing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <UnifiedLandingHub
                    onStartSajuStory={() => setStage('story')}
                    onSkipToSajuInput={() => setStage('input')}
                    onSelectMode={(nextMode) => {
                      if (nextMode === 'saju') {
                        setStage('input');
                      } else {
                        setMode(nextMode);
                      }
                    }}
                    onResumeSaved={
                      hasUserSubmittedProfile
                        ? () => {
                            setChapter(0);
                            setStage('result');
                          }
                        : undefined
                    }
                    savedProfileName={
                      hasUserSubmittedProfile ? activeProfile.name : undefined
                    }
                  />
                </motion.div>
              )}

              {mode === 'saju' && stage === 'story' && (
                <motion.div
                  key="stage-story"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                >
                  <StoryIntroStage
                    focusTopic={focusTopic}
                    onSelectFocusTopic={setFocusTopic}
                    onComplete={() => setStage('input')}
                    onSkip={() => setStage('input')}
                  />
                </motion.div>
              )}

              {mode === 'saju' && stage === 'input' && (
                <motion.div
                  key="stage-input"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                >
                  <ConversationalInputStage
                    initialValue={activeProfile}
                    onSubmit={handleStartSajuReading}
                    onBackToStory={() => setStage('story')}
                  />
                </motion.div>
              )}

              {mode === 'saju' && stage === 'ritual' && (
                <motion.div
                  key="stage-ritual"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.02 }}
                  transition={{ duration: 0.25 }}
                >
                  <RitualLoadingStage
                    userName={activeProfile.name}
                    onComplete={() => {
                      setChapter(0);
                      setStage('result');
                    }}
                  />
                </motion.div>
              )}

              {mode === 'saju' && stage === 'result' && (
                <motion.div
                  key="stage-result"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <ChapterResultStage
                    sajuResult={sajuResult}
                    focusTopic={focusTopic}
                    chapter={chapter}
                    onChangeChapter={setChapter}
                    pillarOrder={pillarOrder}
                    onTogglePillarOrder={togglePillarOrder}
                    isSharedView={isSharedView}
                    onClaimOwnReading={claimOwnReading}
                    onStartNewReading={() => setStage('input')}
                    onReplayOpening={() => setStage('story')}
                    onOpenPosterModal={openExportModal}
                    compatibility={compatibility}
                    profiles={profiles}
                    personAId={personAId}
                    personBId={personBId}
                    onSelectPersonA={setPersonAId}
                    onSelectPersonB={setPersonBId}
                    onCustomInputPersonA={(input) =>
                      saveCustomCompatibilityProfile('A', input)
                    }
                    onCustomInputPersonB={(input) =>
                      saveCustomCompatibilityProfile('B', input)
                    }
                    onSwitchMode={(next) => {
                      stopVoice();
                      setMode(next);
                    }}
                  />
                </motion.div>
              )}

              {mode === 'manseryeok' && (
                <motion.div
                  key="mode-manseryeok"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <Suspense
                    fallback={
                      <LazyViewFallback label="정통 만세력을 펼치는 중입니다..." />
                    }
                  >
                    <ManseryeokView
                      activeProfile={activeManseryeokProfile}
                      sajuResult={activeManseryeokSaju}
                      pillarOrder={pillarOrder}
                      onTogglePillarOrder={togglePillarOrder}
                      onUpdateProfile={handleManseryeokProfileUpdate}
                      onSwitchMode={handleDisciplineSwitchMode}
                    />
                  </Suspense>
                </motion.div>
              )}

              {mode === 'tojeong' && (
                <motion.div
                  key="mode-tojeong"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <Suspense
                    fallback={
                      <LazyViewFallback label="토정비결 144괘를 펼치는 중입니다..." />
                    }
                  >
                    <TojeongView
                      activeProfile={activeTojeongProfile}
                      onUpdateProfile={handleTojeongProfileUpdate}
                      initialTargetYear={initialTojeongYear}
                      onSwitchMode={handleDisciplineSwitchMode}
                    />
                  </Suspense>
                </motion.div>
              )}

              {mode === 'iching' && (
                <motion.div
                  key="mode-iching"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <Suspense
                    fallback={
                      <LazyViewFallback label="주역 64괘 점단을 여는 중입니다..." />
                    }
                  >
                    <IChingView
                      initialReading={initialIChingReading}
                      onSwitchMode={handleDisciplineSwitchMode}
                    />
                  </Suspense>
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          <ExportShareModal
            open={mode === 'saju' && exportModalOpen}
            onClose={closeExportModal}
            result={sajuResult}
            theme={theme}
            pillarOrder={pillarOrder}
          />
        </div>
      </MotionConfig>
    </MotionProvider>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <SajuStoreProvider>
        <CheongmyeongStoryShell />
      </SajuStoreProvider>
    </ErrorBoundary>
  );
}

export default App;
