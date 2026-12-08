import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameOverlays } from './components/GameOverlays';
import { CatchGameEngine } from './game/engine';
import { getLevelConfig } from './game/levels';
import { HudSnapshot } from './game/types';

const LEVEL_1 = getLevelConfig(1);

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  score: 0,
  lives: 3,
  maxLives: 3,
  speedMultiplier: 1,
  streak: 0,
  bestStreak: 0,
  bestScore: 0,
  goalScore: 50,
  congratulationsReached: false,
  showHitboxes: false,
  muted: false,
  powerUps: {
    wideRemaining: 0,
    wideDuration: 8,
    slowRemaining: 0,
    slowDuration: 7,
  },
  debuffs: {
    stunRemaining: 0,
    stunDuration: 1.6,
    chillRemaining: 0,
    chillDuration: 3.5,
  },
  currentLevel: 1,
  levelName: LEVEL_1.name,
  levelFeatureSummary: LEVEL_1.featureSummary,
  levelCatches: 0,
  levelTargetCatches: LEVEL_1.targetCatches,
  campaignCleared: false,
  highestUnlockedLevel: 1,
  selectedStartLevel: 1,
  isDarkSky: LEVEL_1.theme.isDarkSky,
  windForce: 0,
  levelBanner: null,
  levelCompleteInfo: null,
};

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CatchGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new CatchGameEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.resize(container.clientWidth, container.clientHeight);
    engine.startLoop();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        engine.resize(width, height);
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleSelectLevel = useCallback((level: number) => {
    engineRef.current?.selectStartLevel(level);
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleNextLevel = useCallback(() => {
    engineRef.current?.proceedToNextLevel();
  }, []);

  const handleContinueWin = useCallback(() => {
    engineRef.current?.continueAfterCongratulations();
  }, []);

  const handleContinueEndless = useCallback(() => {
    engineRef.current?.continueEndlessMode();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartGame();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleResetProgress = useCallback(() => {
    engineRef.current?.resetAllProgress();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMuted();
  }, []);

  const handleToggleHitboxes = useCallback(() => {
    engineRef.current?.toggleHitboxes();
  }, []);

  return (
    <main
      ref={containerRef}
      className="relative h-screen w-screen overflow-hidden select-none bg-[#2b8fd9]"
    >
      {/* Isolated 60fps HTML5 2D Canvas Stage */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label="Catch the Falling Objects 2D Canvas Game"
      />

      {/* World-Matched Perimeter HUD & Non-Blocking Level Banner */}
      <GameHUD
        hud={hud}
        onTogglePause={handleTogglePause}
        onRestart={handleRestart}
        onResetProgress={handleResetProgress}
        onToggleMute={handleToggleMute}
        onToggleHitboxes={handleToggleHitboxes}
      />

      {/* State-Driven Overlays (Title, Pause, Level Complete, Score 50, Campaign Victory, Game Over) */}
      <GameOverlays
        hud={hud}
        onSelectLevel={handleSelectLevel}
        onStart={handleStart}
        onResume={handleTogglePause}
        onNextLevel={handleNextLevel}
        onContinueWin={handleContinueWin}
        onContinueEndless={handleContinueEndless}
        onRestart={handleRestart}
        onReturnToTitle={handleReturnToTitle}
        onResetProgress={handleResetProgress}
      />
    </main>
  );
}
