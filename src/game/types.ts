import { LevelTheme } from './levels';

export type GamePhase =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'CONGRATULATIONS'
  | 'CAMPAIGN_VICTORY'
  | 'GAME_OVER';

export type PowerUpKind = 'powerup_wide' | 'powerup_slow' | 'powerup_life';

export type HazardKind = 'hazard_thunder' | 'hazard_thorn' | 'hazard_frost';

export type FallingObjectKind = 'apple' | 'star' | 'gem' | 'orange' | PowerUpKind | HazardKind;

export interface ActivePowerUpTimers {
  wideRemaining: number;
  wideDuration: number;
  slowRemaining: number;
  slowDuration: number;
}

export interface ActiveDebuffTimers {
  stunRemaining: number;
  stunDuration: number;
  chillRemaining: number;
  chillDuration: number;
}

export interface LevelBannerState {
  level: number;
  name: string;
  hint: string;
  newlyUnlocked: boolean;
  remaining: number;
}

export interface LevelCompleteInfo {
  completedLevel: number;
  completedLevelName: string;
  nextLevel: number;
  nextLevelName: string;
  nextLevelFeature: string;
  nextLevelTargetCatches: number;
  newlyUnlocked: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  lives: number;
  maxLives: number;
  speedMultiplier: number;
  streak: number;
  bestStreak: number;
  bestScore: number;
  goalScore: number;
  congratulationsReached: boolean;
  showHitboxes: boolean;
  muted: boolean;
  powerUps: ActivePowerUpTimers;
  debuffs: ActiveDebuffTimers;
  // 5-level progressive unlock state
  currentLevel: number;
  levelName: string;
  levelFeatureSummary: string;
  levelCatches: number;
  levelTargetCatches: number;
  campaignCleared: boolean;
  highestUnlockedLevel: number;
  selectedStartLevel: number;
  isDarkSky: boolean;
  windForce: number;
  levelBanner: LevelBannerState | null;
  levelCompleteInfo: LevelCompleteInfo | null;
}

export interface BasketState {
  x: number;
  y: number;
  width: number;
  baseWidth: number;
  height: number;
  vx: number;
  maxSpeed: number;
  tilt: number;
  scaleX: number;
  scaleY: number;
  scaleVelX: number;
  scaleVelY: number;
  catchGlow: number;
}

export interface FallingObject {
  id: number;
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  kind: FallingObjectKind;
  rotation: number;
  rotationSpeed: number;
  wobblePhase: number;
  wobbleAmp: number;
}

export interface SpawnTelegraph {
  x: number;
  kind: FallingObjectKind;
  timer: number;
  duration: number;
  size: number;
  vy: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  rotation: number;
  rotationSpeed: number;
  shape: 'circle' | 'diamond' | 'rect';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  opacity: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftPhase: number;
  alpha: number;
}

export interface StarPoint {
  xRatio: number;
  yRatio: number;
  radius: number;
  twinklePhase: number;
  twinkleSpeed: number;
}

export interface WindStreak {
  x: number;
  y: number;
  length: number;
  speedScale: number;
  alpha: number;
}

export interface RenderState {
  width: number;
  height: number;
  groundY: number;
  phase: GamePhase;
  time: number;
  score: number;
  goalScore: number;
  currentLevel: number;
  lives: number;
  streak: number;
  theme: LevelTheme;
  windForce: number;
  windStreaks: WindStreak[];
  stars: StarPoint[];
  basket: BasketState;
  fallingObjects: FallingObject[];
  telegraphs: SpawnTelegraph[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  clouds: Cloud[];
  motes: AmbientMote[];
  missFlashAlpha: number;
  catchFlashAlpha: number;
  shakeX: number;
  shakeY: number;
  showHitboxes: boolean;
  powerUps: ActivePowerUpTimers;
  debuffs: ActiveDebuffTimers;
}
