import {
  ArrowLeftRight,
  Eye,
  Hourglass,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  onTogglePause: () => void;
  onRestart: () => void;
  onResetProgress: () => void;
  onToggleMute: () => void;
  onToggleHitboxes: () => void;
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 transition-transform duration-200 ${
        filled ? 'scale-105' : 'scale-90 opacity-75'
      }`}
      aria-hidden="true"
    >
      <path
        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
        fill={filled ? '#ef4444' : '#e7d8c3'}
        stroke={filled ? '#7f1d1d' : '#a89378'}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {filled && (
        <ellipse
          cx="8.4"
          cy="7.6"
          rx="1.8"
          ry="1.1"
          transform="rotate(-28 8.4 7.6)"
          fill="#ffffff"
          opacity="0.55"
        />
      )}
    </svg>
  );
}

export function GameHUD({
  hud,
  onTogglePause,
  onRestart,
  onResetProgress,
  onToggleMute,
  onToggleHitboxes,
}: GameHUDProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const isTitle = hud.phase === 'TITLE';
  const canPause = hud.phase === 'PLAYING' || hud.phase === 'PAUSED';
  const isEndless = hud.campaignCleared;
  const stageProgress = isEndless
    ? 100
    : Math.min(100, Math.round((hud.levelCatches / Math.max(1, hud.levelTargetCatches)) * 100));

  const wideActive = hud.powerUps.wideRemaining > 0;
  const slowActive = hud.powerUps.slowRemaining > 0;
  const stunActive = hud.debuffs.stunRemaining > 0;
  const chillActive = hud.debuffs.chillRemaining > 0;
  const windActive = Math.abs(hud.windForce) >= 18;
  const showBanner = hud.phase === 'PLAYING' && hud.levelBanner !== null;
  const hasProgressToReset = hud.highestUnlockedLevel > 1 || hud.bestScore > 0;

  if (isTitle) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-end gap-2 p-4 sm:p-5">
        <div className="pointer-events-auto flex items-center gap-2">
          {confirmReset ? (
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#7f1d1d] bg-[#fef2f2] px-2.5 py-1 shadow-[0_3px_0_#7f1d1d]">
              <span className="text-xs font-bold text-[#991b1b] whitespace-nowrap">
                Lock Levels 2–5?
              </span>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetProgress();
                }}
                className="rounded-lg bg-[#dc2626] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#b91c1c] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg bg-[#fffaf0] border border-[#d6c2a5] px-2 py-1 text-xs font-bold text-[#3b1e0a] hover:bg-[#fef3c7] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              disabled={!hasProgressToReset}
              title={
                hasProgressToReset
                  ? 'Reset best score and lock Levels 2–5 again'
                  : 'All levels are already at initial state (Level 1 unlocked)'
              }
              className="flex h-10 items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fffaf0] px-3 text-xs sm:text-sm font-bold text-[#3b1e0a] shadow-[0_3px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fef08a] whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Reset Progress</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
            title={hud.muted ? 'Unmute sound (M)' : 'Mute sound (M)'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#5c2d0c] bg-[#fffaf0] text-[#3b1e0a] shadow-[0_3px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fef08a] cursor-pointer"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-3 p-3 sm:px-5 sm:py-4">
        {/* Left Perimeter Column: Level, Score, Lives, Speed + Active Buff & Debuff Timers */}
        <div className="flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-3.5 sm:gap-5 rounded-2xl border-2 border-[#5c2d0c] bg-[#fffaf0] px-4 py-2.5 text-[#2b1e16] shadow-[0_4px_0_rgba(92,45,12,0.85)]">
            {/* Level & Stage Clear Progress */}
            <div className="flex flex-col min-w-[96px]">
              <div className="flex items-baseline justify-between gap-2 leading-none">
                <span className="font-display text-sm font-bold text-[#9a3412] whitespace-nowrap">
                  Level {hud.currentLevel}
                </span>
                <span className="font-mono-num text-[11px] font-bold text-[#8c6b50]">
                  {isEndless
                    ? 'Endless'
                    : `${Math.min(hud.levelCatches, hud.levelTargetCatches)}/${hud.levelTargetCatches}`}
                </span>
              </div>
              <div
                className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e9dcc9]"
                role="progressbar"
                aria-valuenow={stageProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={
                  isEndless ? 'Endless high-score mode active' : `Progress to clear Level ${hud.currentLevel}`
                }
              >
                <div
                  className={`h-full rounded-full transition-transform duration-150 origin-left ${
                    isEndless ? 'bg-[#10b981]' : 'bg-[#f59e0b]'
                  }`}
                  style={{ transform: `scaleX(${stageProgress / 100})` }}
                />
              </div>
            </div>

            <div className="hidden sm:block h-7 w-px bg-[#dfd0ba]" aria-hidden="true" />

            {/* Score Readout */}
            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="text-xs font-semibold text-[#7c5c43]">Score</span>
              <span className="font-mono-num text-xl font-bold text-[#2b1e16]">
                {hud.score}
              </span>
            </div>

            <div className="hidden sm:block h-7 w-px bg-[#dfd0ba]" aria-hidden="true" />

            {/* Lives Cluster (Custom SVG Hearts + accessible count) */}
            <div
              className="flex items-center gap-1.5"
              aria-label={`Lives remaining: ${hud.lives} of ${hud.maxLives}`}
            >
              <div className="flex items-center gap-0.5 sm:gap-1">
                {Array.from({ length: hud.maxLives }).map((_, idx) => (
                  <HeartIcon key={idx} filled={idx < hud.lives} />
                ))}
              </div>
              <span className="font-mono-num text-xs font-bold text-[#7c5c43] ml-0.5">
                {hud.lives}/{hud.maxLives}
              </span>
            </div>

            <div className="hidden lg:block h-7 w-px bg-[#dfd0ba]" aria-hidden="true" />

            {/* Unboxed Speed, Best & Active Wind Readout */}
            <div className="hidden lg:flex items-center gap-3 text-xs font-semibold text-[#6e5038]">
              <span>
                Speed{' '}
                <strong
                  className={`font-mono-num text-sm ${
                    slowActive ? 'text-[#0369a1]' : 'text-[#2b1e16]'
                  }`}
                >
                  {hud.speedMultiplier.toFixed(1)}x
                </strong>
              </span>
              <span aria-hidden="true" className="text-[#c5b094]">
                ·
              </span>
              <span>
                Best{' '}
                <strong className="font-mono-num text-sm text-[#2b1e16]">
                  {hud.bestScore}
                </strong>
              </span>
              {windActive && (
                <>
                  <span aria-hidden="true" className="text-[#c5b094]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#0369a1] font-bold">
                    <Wind className="h-3.5 w-3.5" />
                    <span>{hud.windForce > 0 ? 'Wind →' : 'Wind ←'}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Active Power-Up & Hazard Debuff Countdown Strip */}
          {(wideActive || slowActive || stunActive || chillActive) && (
            <div className="flex flex-wrap items-center gap-2">
              {stunActive && (
                <div className="flex items-center gap-2.5 rounded-xl border-2 border-[#854d0e] bg-[#fef9c3] px-3 py-1.5 text-[#713f12] shadow-[0_3px_0_rgba(133,77,14,0.85)]">
                  <Zap className="h-4 w-4 shrink-0 text-[#ca8a04] fill-current" />
                  <div className="flex flex-col min-w-[92px]">
                    <div className="flex items-baseline justify-between gap-2 text-xs font-bold leading-none">
                      <span className="whitespace-nowrap">Stunned!</span>
                      <span className="font-mono-num text-[#a16207]">
                        {hud.debuffs.stunRemaining.toFixed(1)}s
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#fde047]">
                      <div
                        className="h-full w-full origin-left rounded-full bg-[#ca8a04] transition-transform duration-100"
                        style={{
                          transform: `scaleX(${Math.max(
                            0,
                            Math.min(1, hud.debuffs.stunRemaining / hud.debuffs.stunDuration)
                          )})`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {chillActive && (
                <div className="flex items-center gap-2.5 rounded-xl border-2 border-[#0369a1] bg-[#e0f2fe] px-3 py-1.5 text-[#0c4a6e] shadow-[0_3px_0_rgba(3,105,161,0.85)]">
                  <Snowflake className="h-4 w-4 shrink-0 text-[#0284c7]" />
                  <div className="flex flex-col min-w-[92px]">
                    <div className="flex items-baseline justify-between gap-2 text-xs font-bold leading-none">
                      <span className="whitespace-nowrap">Chilled</span>
                      <span className="font-mono-num text-[#0369a1]">
                        {hud.debuffs.chillRemaining.toFixed(1)}s
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#bae6fd]">
                      <div
                        className="h-full w-full origin-left rounded-full bg-[#0284c7] transition-transform duration-100"
                        style={{
                          transform: `scaleX(${Math.max(
                            0,
                            Math.min(1, hud.debuffs.chillRemaining / hud.debuffs.chillDuration)
                          )})`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {wideActive && (
                <div className="flex items-center gap-2.5 rounded-xl border-2 border-[#065f46] bg-[#ecfdf5] px-3 py-1.5 text-[#064e3b] shadow-[0_3px_0_rgba(6,95,70,0.8)]">
                  <ArrowLeftRight className="h-4 w-4 shrink-0 text-[#059669]" />
                  <div className="flex flex-col min-w-[96px]">
                    <div className="flex items-baseline justify-between gap-2 text-xs font-bold leading-none">
                      <span className="whitespace-nowrap">Wide Basket</span>
                      <span className="font-mono-num text-[#047857]">
                        {hud.powerUps.wideRemaining.toFixed(1)}s
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#a7f3d0]">
                      <div
                        className="h-full w-full origin-left rounded-full bg-[#10b981] transition-transform duration-100"
                        style={{
                          transform: `scaleX(${Math.max(
                            0,
                            Math.min(1, hud.powerUps.wideRemaining / hud.powerUps.wideDuration)
                          )})`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {slowActive && (
                <div className="flex items-center gap-2.5 rounded-xl border-2 border-[#075985] bg-[#f0f9ff] px-3 py-1.5 text-[#0c4a6e] shadow-[0_3px_0_rgba(7,89,133,0.8)]">
                  <Hourglass className="h-4 w-4 shrink-0 text-[#0284c7]" />
                  <div className="flex flex-col min-w-[96px]">
                    <div className="flex items-baseline justify-between gap-2 text-xs font-bold leading-none">
                      <span className="whitespace-nowrap">Slow Time</span>
                      <span className="font-mono-num text-[#0369a1]">
                        {hud.powerUps.slowRemaining.toFixed(1)}s
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#bae6fd]">
                      <div
                        className="h-full w-full origin-left rounded-full bg-[#06b6d4] transition-transform duration-100"
                        style={{
                          transform: `scaleX(${Math.max(
                            0,
                            Math.min(1, hud.powerUps.slowRemaining / hud.powerUps.slowDuration)
                          )})`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Perimeter Controls (Pointer-Events Enabled) */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePause}
            disabled={!canPause}
            className="flex h-10 items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fef08a] px-3.5 text-sm font-bold text-[#3b1e0a] shadow-[0_3px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-45 disabled:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fef08a] whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            {hud.phase === 'PAUSED' ? (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span>Pause</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex h-10 items-center gap-1.5 rounded-xl border-2 border-[#5c2d0c] bg-[#fffaf0] px-3.5 text-sm font-bold text-[#3b1e0a] shadow-[0_3px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fef08a] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">Restart</span>
          </button>

          <button
            type="button"
            onClick={onToggleHitboxes}
            aria-pressed={hud.showHitboxes}
            aria-label="Toggle 2D hitbox and coordinate overlay"
            title="Toggle AABB Hitboxes & Coordinates (H)"
            className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#5c2d0c] shadow-[0_3px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fef08a] cursor-pointer ${
              hud.showHitboxes
                ? 'bg-[#22c55e] text-white'
                : 'bg-[#fffaf0] text-[#3b1e0a]'
            }`}
          >
            <Eye className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
            title={hud.muted ? 'Unmute sound (M)' : 'Mute sound (M)'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#5c2d0c] bg-[#fffaf0] text-[#3b1e0a] shadow-[0_3px_0_#5c2d0c] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fef08a] cursor-pointer"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Non-Blocking Celebratory Level-Up / Unlock Banner during live play */}
      {showBanner && hud.levelBanner && (
        <div
          key={`${hud.levelBanner.level}-${hud.levelBanner.newlyUnlocked}`}
          className="pointer-events-none fixed inset-x-0 top-20 sm:top-22 z-20 flex justify-center px-4"
          aria-live="polite"
        >
          <div className="animate-modal-enter flex flex-col items-center rounded-2xl border-2 border-[#92400e] bg-[#fffbeb] px-6 py-2.5 text-center shadow-[0_5px_0_rgba(146,64,14,0.85),0_12px_28px_rgba(15,23,42,0.22)]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#b45309]">
              {hud.levelBanner.newlyUnlocked && <Sparkles className="h-3.5 w-3.5 text-[#d97706]" />}
              <span>
                {hud.levelBanner.newlyUnlocked
                  ? `Level ${hud.levelBanner.level} Unlocked`
                  : `Level ${hud.levelBanner.level}`}
              </span>
            </div>
            <div className="font-display text-xl sm:text-2xl font-bold leading-tight text-[#3b1e0a]">
              {hud.levelBanner.name}
            </div>
            <div className="mt-0.5 text-xs sm:text-sm font-semibold text-[#6e5038]">
              {hud.levelBanner.hint}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
