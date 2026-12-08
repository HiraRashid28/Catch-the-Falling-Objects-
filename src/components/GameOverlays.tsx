import { useEffect, useState } from 'react';
import { ArrowRight, Home, Layers, Lock, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { LEVELS } from '../game/levels';
import { HudSnapshot } from '../game/types';
import { TitleLockup } from './TitleLockup';

interface GameOverlaysProps {
  hud: HudSnapshot;
  onSelectLevel: (level: number) => void;
  onStart: () => void;
  onResume: () => void;
  onNextLevel: () => void;
  onContinueWin: () => void;
  onContinueEndless: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onResetProgress: () => void;
}

export function GameOverlays({
  hud,
  onSelectLevel,
  onStart,
  onResume,
  onNextLevel,
  onContinueWin,
  onContinueEndless,
  onRestart,
  onReturnToTitle,
  onResetProgress,
}: GameOverlaysProps) {
  const [confirmResetModal, setConfirmResetModal] = useState(false);

  useEffect(() => {
    setConfirmResetModal(false);
  }, [hud.phase]);
  if (hud.phase === 'PLAYING') {
    return null;
  }

  // 1. Live-World Title Screen with 5-Level Progressive Lock/Unlock Strip
  if (hud.phase === 'TITLE') {
    const captionColorClass = hud.isDarkSky
      ? 'text-[#f8fafc] drop-shadow-[0_1px_2px_rgba(15,23,42,0.85)]'
      : 'text-[#1f3b26] drop-shadow-[0_1px_0_rgba(255,255,255,0.75)]';
    const hintColorClass = hud.isDarkSky
      ? 'text-[#e2e8f0] drop-shadow-[0_1px_2px_rgba(15,23,42,0.85)]'
      : 'text-[#1e3a24] drop-shadow-[0_1px_0_rgba(255,255,255,0.65)]';

    return (
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-center px-4 pb-10">
        <div className="flex flex-col items-center text-center max-w-xl w-full">
          <TitleLockup />

          {/* 5-Level Progressive Unlock Strip (Lv 1 unlocked initially; Lv 2–5 unlock sequentially) */}
          <div className="pointer-events-auto mt-3 flex flex-col items-center w-full">
            <div
              className="flex items-center justify-center gap-2 sm:gap-2.5 flex-wrap"
              role="group"
              aria-label="Level progression"
            >
              {LEVELS.map((lvl) => {
                const isUnlocked = lvl.level <= hud.highestUnlockedLevel;
                const isSelected = lvl.level === hud.selectedStartLevel;

                return (
                  <button
                    key={lvl.level}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => onSelectLevel(lvl.level)}
                    aria-pressed={isSelected}
                    title={
                      isUnlocked
                        ? `Level ${lvl.level}: ${lvl.name}`
                        : `Locked — Clear Level ${lvl.level - 1} to unlock`
                    }
                    className={`flex h-11 min-w-[68px] sm:min-w-[78px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-sm font-bold transition-transform duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fef08a] ${
                      !isUnlocked
                        ? 'border-[#5c2d0c]/45 bg-[#fffaf0]/60 text-[#6e5038]/80 cursor-not-allowed'
                        : isSelected
                          ? 'border-[#14532d] bg-[#fef08a] text-[#3b1e0a] shadow-[0_4px_0_#5c2d0c] -translate-y-0.5 cursor-pointer'
                          : 'border-[#5c2d0c] bg-[#fffaf0] text-[#3b1e0a] shadow-[0_3px_0_#5c2d0c] hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer'
                    }`}
                  >
                    {!isUnlocked && <Lock className="h-3.5 w-3.5 shrink-0 opacity-80" />}
                    <span className="font-mono-num">Lv {lvl.level}</span>
                  </button>
                );
              })}
            </div>

            {/* Clean unboxed single-line summary of the selected level's theme & feature */}
            <p className={`mt-3 text-xs sm:text-sm font-semibold max-w-lg ${captionColorClass}`}>
              <span>Level {hud.selectedStartLevel}</span>
              <span aria-hidden="true" className="mx-1.5 opacity-60">
                ·
              </span>
              <span>{hud.levelName}</span>
              <span aria-hidden="true" className="mx-1.5 opacity-60">
                ·
              </span>
              <span>{hud.levelFeatureSummary}</span>
            </p>
          </div>

          <div className="pointer-events-auto mt-6 flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={onStart}
              className="font-display flex items-center gap-2.5 rounded-2xl border-[3px] border-[#14532d] bg-[#22c55e] px-9 py-3.5 text-xl font-bold tracking-wide text-white shadow-[0_6px_0_#14532d,0_12px_24px_rgba(20,83,45,0.3)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#16a34a] active:translate-y-1 active:shadow-[0_2px_0_#14532d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#fef08a] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>
                {hud.selectedStartLevel > 1
                  ? `Start Level ${hud.selectedStartLevel}`
                  : 'Start Game'}
              </span>
            </button>

            <p className={`text-xs sm:text-sm font-semibold tracking-wide ${hintColorClass}`}>
              ← → Move · Space / P Pause · R Restart · H Hitboxes
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Pause Modal
  if (hud.phase === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1e293b]/45 px-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-heading"
          className="animate-modal-enter w-full max-w-sm rounded-3xl border-[3px] border-[#5c2d0c] bg-[#fffaf0] p-7 text-center text-[#2b1e16] shadow-[0_8px_0_#5c2d0c,0_20px_40px_rgba(15,23,42,0.35)]"
        >
          <h2 id="pause-heading" className="font-display text-3xl font-bold text-[#3b1e0a]">
            Game Paused
          </h2>
          <p className="mt-1.5 text-sm font-semibold text-[#7c5c43]">
            Level {hud.currentLevel} · {hud.levelName}
          </p>

          <div className="mt-5 flex items-center justify-center gap-6 border-y border-[#e7d8c3] py-3 text-sm font-semibold text-[#6e5038]">
            <div>
              Score{' '}
              <span className="font-mono-num text-base font-bold text-[#2b1e16]">
                {hud.score}
              </span>
            </div>
            <span aria-hidden="true" className="text-[#c5b094]">
              ·
            </span>
            <div>
              Lives{' '}
              <span className="font-mono-num text-base font-bold text-[#dc2626]">
                {hud.lives}/{hud.maxLives}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="font-display flex items-center gap-2 rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-5 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14532d] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532d] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="font-display flex items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fef3c7] px-4 py-2.5 text-base font-bold text-[#3b1e0a] shadow-[0_4px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5c2d0c] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className="font-display flex items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fffaf0] px-4 py-2.5 text-base font-bold text-[#3b1e0a] shadow-[0_4px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5c2d0c] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="h-4 w-4" />
              <span>Levels</span>
            </button>
          </div>

          <div className="mt-4 pt-3 border-t border-[#e7d8c3] flex items-center justify-center">
            {confirmResetModal ? (
              <div className="flex items-center gap-2 text-xs font-bold text-[#7f1d1d]">
                <span>Lock Levels 2–5 &amp; reset best?</span>
                <button
                  type="button"
                  onClick={onResetProgress}
                  className="rounded-lg border border-[#7f1d1d] bg-[#dc2626] px-2.5 py-1 text-white cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetModal(false)}
                  className="rounded-lg border border-[#5c2d0c] bg-[#fef3c7] px-2 py-1 text-[#3b1e0a] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmResetModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8c5a3c] hover:text-[#b91c1c] transition-colors cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Reset Game &amp; Lock Levels</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2.5. Level Complete Congratulations Modal (after clearing Level 1–4)
  if (hud.phase === 'LEVEL_COMPLETE' && hud.levelCompleteInfo) {
    const info = hud.levelCompleteInfo;
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1e293b]/45 px-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="level-complete-heading"
          className="animate-modal-enter w-full max-w-md rounded-3xl border-[3px] border-[#92400e] bg-[#fffbeb] p-7 text-center text-[#2b1e16] shadow-[0_8px_0_#92400e,0_20px_44px_rgba(15,23,42,0.35)]"
        >
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#92400e] bg-[#fde047] text-[#92400e] shadow-[0_4px_0_#92400e]">
            <Sparkles className="h-8 w-8" />
          </div>

          <h2 id="level-complete-heading" className="font-display text-3xl font-bold text-[#92400e]">
            Congratulations!
          </h2>
          <p className="mt-1.5 text-sm sm:text-base font-bold text-[#3b1e0a]">
            Level {info.completedLevel} Complete · {info.completedLevelName}
          </p>
          <p className="mt-1 text-xs sm:text-sm font-medium text-[#6e5038]">
            {info.newlyUnlocked ? `Level ${info.nextLevel} Unlocked! ` : ''}
            Up next: <strong className="font-bold text-[#3b1e0a]">{info.nextLevelName}</strong> (
            <span className="font-mono-num font-bold text-[#92400e]">
              {info.nextLevelTargetCatches} catches
            </span>
            ) — {info.nextLevelFeature}
          </p>

          <div className="mt-5 flex items-center justify-center gap-5 border-y border-[#f3d99d] py-3 text-sm font-semibold text-[#78512c]">
            <div>
              Score{' '}
              <span className="font-mono-num text-base font-bold text-[#2b1e16]">
                {hud.score}
              </span>
            </div>
            <span aria-hidden="true" className="text-[#d6b370]">
              ·
            </span>
            <div>
              Lives{' '}
              <span className="font-mono-num text-base font-bold text-[#dc2626]">
                {hud.lives}/{hud.maxLives}
              </span>
            </div>
            <span aria-hidden="true" className="text-[#d6b370]">
              ·
            </span>
            <div>
              Unlocked{' '}
              <span className="font-mono-num text-base font-bold text-[#15803d]">
                Lv {hud.highestUnlockedLevel}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNextLevel}
              className="font-display flex items-center gap-2 rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14532d] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532d] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Next Level (Lv {info.nextLevel})</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className="font-display flex items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fffaf0] px-5 py-2.5 text-base font-bold text-[#3b1e0a] shadow-[0_4px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5c2d0c] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="h-4 w-4" />
              <span>Home Page</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Score 50 Milestone Congratulations Modal
  if (hud.phase === 'CONGRATULATIONS') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1e293b]/40 px-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="win-heading"
          className="animate-modal-enter w-full max-w-md rounded-3xl border-[3px] border-[#92400e] bg-[#fffbeb] p-7 text-center text-[#2b1e16] shadow-[0_8px_0_#92400e,0_20px_44px_rgba(15,23,42,0.35)]"
        >
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#92400e] bg-[#fde047] text-[#92400e] shadow-[0_4px_0_#92400e]">
            <Trophy className="h-8 w-8" />
          </div>

          <h2 id="win-heading" className="font-display text-3xl font-bold text-[#92400e]">
            Congratulations!
          </h2>
          <p className="mt-2 text-sm sm:text-base font-medium text-[#5c3d24]">
            You reached the{' '}
            <strong className="font-mono-num font-bold text-[#b45309]">Score 50</strong> milestone
            on Level {hud.currentLevel} ({hud.levelName})! Keep playing to conquer all 5 levels.
          </p>

          <div className="mt-5 flex items-center justify-center gap-5 border-y border-[#f3d99d] py-3 text-sm font-semibold text-[#78512c]">
            <div>
              Score{' '}
              <span className="font-mono-num text-base font-bold text-[#2b1e16]">
                {hud.score}
              </span>
            </div>
            <span aria-hidden="true" className="text-[#d6b370]">
              ·
            </span>
            <div>
              Best Streak{' '}
              <span className="font-mono-num text-base font-bold text-[#b45309]">
                {hud.bestStreak}
              </span>
            </div>
            <span aria-hidden="true" className="text-[#d6b370]">
              ·
            </span>
            <div>
              Lives{' '}
              <span className="font-mono-num text-base font-bold text-[#dc2626]">
                {hud.lives}/{hud.maxLives}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onContinueWin}
              className="font-display flex items-center gap-2 rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-5 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14532d] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532d] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Keep Playing</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="font-display flex items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fffaf0] px-4 py-2.5 text-base font-bold text-[#3b1e0a] shadow-[0_4px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5c2d0c] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className="font-display flex items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fef3c7] px-4 py-2.5 text-base font-bold text-[#3b1e0a] shadow-[0_4px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5c2d0c] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="h-4 w-4" />
              <span>Home Page</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3.5. Level 5 Final Campaign Victory Modal
  if (hud.phase === 'CAMPAIGN_VICTORY') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1e293b]/45 px-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="campaign-victory-heading"
          className="animate-modal-enter w-full max-w-md rounded-3xl border-[3px] border-[#14532d] bg-[#fffbeb] p-7 text-center text-[#2b1e16] shadow-[0_8px_0_#14532d,0_20px_44px_rgba(15,23,42,0.38)]"
        >
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#92400e] bg-[#fde047] text-[#92400e] shadow-[0_4px_0_#92400e]">
            <Trophy className="h-8 w-8" />
          </div>

          <h2
            id="campaign-victory-heading"
            className="font-display text-3xl font-bold text-[#15803d]"
          >
            All 5 Levels Complete!
          </h2>
          <p className="mt-2 text-sm sm:text-base font-medium text-[#5c3d24]">
            You mastered <strong className="font-bold text-[#3b1e0a]">Starlight Grove</strong> and
            beat the entire orchard campaign! Jump into Endless Mode to push your high score even
            further.
          </p>

          <div className="mt-5 flex items-center justify-center gap-5 border-y border-[#f3d99d] py-3 text-sm font-semibold text-[#78512c]">
            <div>
              Score{' '}
              <span className="font-mono-num text-base font-bold text-[#2b1e16]">
                {hud.score}
              </span>
            </div>
            <span aria-hidden="true" className="text-[#d6b370]">
              ·
            </span>
            <div>
              Best Streak{' '}
              <span className="font-mono-num text-base font-bold text-[#b45309]">
                {hud.bestStreak}
              </span>
            </div>
            <span aria-hidden="true" className="text-[#d6b370]">
              ·
            </span>
            <div>
              Lives{' '}
              <span className="font-mono-num text-base font-bold text-[#dc2626]">
                {hud.lives}/{hud.maxLives}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onContinueEndless}
              className="font-display flex items-center gap-2 rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-5 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14532d] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532d] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Endless Mode</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="font-display flex items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fffaf0] px-4 py-2.5 text-base font-bold text-[#3b1e0a] shadow-[0_4px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5c2d0c] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className="font-display flex items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fef3c7] px-4 py-2.5 text-base font-bold text-[#3b1e0a] shadow-[0_4px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5c2d0c] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="h-4 w-4" />
              <span>Home Page</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Game Over Modal
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1e293b]/50 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-heading"
        className="animate-modal-enter w-full max-w-sm rounded-3xl border-[3px] border-[#7f1d1d] bg-[#fffaf0] p-7 text-center text-[#2b1e16] shadow-[0_8px_0_#7f1d1d,0_20px_44px_rgba(15,23,42,0.4)]"
      >
        <h2 id="gameover-heading" className="font-display text-3xl font-bold text-[#b91c1c]">
          Game Over
        </h2>
        <p className="mt-1.5 text-sm font-semibold text-[#6e5038]">
          Reached Level {hud.currentLevel} · {hud.levelName}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 border-y border-[#e7d8c3] py-4">
          <div className="flex flex-col items-center">
            <span className="text-xs font-semibold text-[#7c5c43]">Score</span>
            <span className="font-mono-num mt-0.5 text-2xl font-bold text-[#2b1e16]">
              {hud.score}
            </span>
          </div>
          <div className="flex flex-col items-center border-x border-[#e7d8c3]">
            <span className="text-xs font-semibold text-[#7c5c43]">Best</span>
            <span className="font-mono-num mt-0.5 text-2xl font-bold text-[#b45309]">
              {hud.bestScore}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs font-semibold text-[#7c5c43]">Unlocked</span>
            <span className="font-mono-num mt-0.5 text-2xl font-bold text-[#15803d]">
              Lv {hud.highestUnlockedLevel}
            </span>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="font-display flex items-center gap-2 rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14532d] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532d] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="font-display flex items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fef3c7] px-5 py-2.5 text-base font-bold text-[#3b1e0a] shadow-[0_4px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5c2d0c] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="h-4 w-4" />
            <span>Levels</span>
          </button>
        </div>

        <div className="mt-4 pt-3 border-t border-[#e7d8c3] flex items-center justify-center">
          {confirmResetModal ? (
            <div className="flex items-center gap-2 text-xs font-bold text-[#7f1d1d]">
              <span>Lock Levels 2–5 &amp; reset best?</span>
              <button
                type="button"
                onClick={onResetProgress}
                className="rounded-lg border border-[#7f1d1d] bg-[#dc2626] px-2.5 py-1 text-white cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetModal(false)}
                className="rounded-lg border border-[#5c2d0c] bg-[#fef3c7] px-2 py-1 text-[#3b1e0a] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmResetModal(true)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8c5a3c] hover:text-[#b91c1c] transition-colors cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Reset Game &amp; Lock Levels</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
