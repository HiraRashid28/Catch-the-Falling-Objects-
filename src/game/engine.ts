import {
  getLevelConfig,
  interpolateTheme,
  LevelTheme,
  MAX_LEVEL,
} from './levels';
import { getObjectAccentColor, renderGameFrame } from './renderer';
import { SoundEngine } from './sound';
import {
  AmbientMote,
  BasketState,
  Cloud,
  FallingObject,
  FallingObjectKind,
  FloatingText,
  GamePhase,
  HazardKind,
  HudSnapshot,
  LevelBannerState,
  LevelCompleteInfo,
  Particle,
  PowerUpKind,
  SpawnTelegraph,
  StarPoint,
  WindStreak,
} from './types';

const BEST_SCORE_STORAGE_KEY = 'catch_falling_objects_best_v1';
const UNLOCKED_LEVEL_STORAGE_KEY = 'catch_falling_objects_unlocked_level_v1';
const GOAL_SCORE = 50;
const MAX_LIVES = 3;
const PARTICLE_POOL_SIZE = 180;
const OBJECT_KINDS: FallingObjectKind[] = ['apple', 'star', 'gem', 'orange'];
const POWERUP_KINDS: PowerUpKind[] = ['powerup_wide', 'powerup_slow'];
const WIDE_BASKET_DURATION = 8.0;
const SLOW_TIME_DURATION = 7.0;
const SLOW_TIME_FALL_SCALE = 0.48;
const THUNDER_STUN_DURATION = 1.6;
const FROST_CHILL_DURATION = 3.5;
const FROST_CHILL_SPEED_SCALE = 0.45;
const THEME_TRANSITION_DURATION = 1.4;
const LEVEL_BANNER_DURATION = 2.5;

function isPowerUpKind(kind: FallingObjectKind): kind is PowerUpKind {
  return kind === 'powerup_wide' || kind === 'powerup_slow' || kind === 'powerup_life';
}

function isHazardKind(kind: FallingObjectKind): kind is HazardKind {
  return kind === 'hazard_thunder' || kind === 'hazard_thorn' || kind === 'hazard_frost';
}

export class CatchGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudChange: (snapshot: HudSnapshot) => void;
  private sound = new SoundEngine();

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;

  private width = 960;
  private height = 640;
  private groundY = 588;

  private phase: GamePhase = 'TITLE';
  private score = 0;
  private lives = MAX_LIVES;
  private streak = 0;
  private bestStreak = 0;
  private bestScore = 0;
  private congratulationsReached = false;
  private campaignVictoryReached = false;
  private showHitboxes = false;

  // 5-level progressive unlock & theme blending state
  private highestUnlockedLevel = 1;
  private selectedStartLevel = 1;
  private currentLevel = 1;
  private levelCatches = 0;
  private fromTheme: LevelTheme;
  private targetTheme: LevelTheme;
  private currentTheme: LevelTheme;
  private themeBlendProgress = 1;
  private levelBanner: LevelBannerState | null = null;
  private levelCompleteInfo: LevelCompleteInfo | null = null;

  // Timing & pacing
  private spawnTimer = 0;
  private titleAmbientSpawnTimer = 0;
  private nextObjectId = 1;
  private lastSpawnX = 480;
  private pendingDoubleDrop: { timer: number; anchorX: number } | null = null;

  // Rare power-up, life-heart & hazard debuff state + HUD sync throttle
  private powerUpCooldown = 5.5;
  private lifeHeartCooldown = 0;
  private wideRemaining = 0;
  private slowRemaining = 0;
  private stunRemaining = 0;
  private chillRemaining = 0;
  private hudSyncTimer = 0;

  // Shifting orchard wind gusts (Levels 4–5)
  private windForce = 0;
  private windPhase = 0;
  private windStreaks: WindStreak[] = [];

  // Feel: hitstop & camera shake
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private shakeX = 0;
  private shakeY = 0;
  private missFlashAlpha = 0;
  private catchFlashAlpha = 0;

  // Input state (separated held vs pointer)
  private held = {
    left: false,
    right: false,
  };
  private pointerActive = false;
  private pointerTargetX: number | null = null;

  // World entities
  private basket: BasketState;
  private fallingObjects: FallingObject[] = [];
  private telegraphs: SpawnTelegraph[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private clouds: Cloud[] = [];
  private motes: AmbientMote[] = [];
  private stars: StarPoint[] = [];

  private reducedMotion = false;

  constructor(canvas: HTMLCanvasElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas rendering context.');
    }
    this.ctx = context;
    this.onHudChange = onHudChange;

    this.bestScore = this.loadBestScore();
    this.highestUnlockedLevel = this.loadUnlockedLevel();
    this.selectedStartLevel = 1;
    this.currentLevel = 1;

    const initialTheme = getLevelConfig(1).theme;
    this.fromTheme = initialTheme;
    this.targetTheme = initialTheme;
    this.currentTheme = initialTheme;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        color: '#fde047',
        alpha: 0,
        life: 0,
        maxLife: 0.6,
        gravity: 340,
        rotation: 0,
        rotationSpeed: 0,
        shape: 'circle',
      });
    }

    this.basket = {
      x: 420,
      y: 540,
      width: 122,
      baseWidth: 122,
      height: 44,
      vx: 0,
      maxSpeed: 640,
      tilt: 0,
      scaleX: 1,
      scaleY: 1,
      scaleVelX: 0,
      scaleVelY: 0,
      catchGlow: 0,
    };

    this.resize(window.innerWidth, window.innerHeight);
    this.initScenery();
    this.bindEvents();
    this.emitHud();
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
  }

  public resize(viewportWidth: number, viewportHeight: number): void {
    const safeW = Math.max(320, Math.floor(viewportWidth));
    const safeH = Math.max(420, Math.floor(viewportHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const prevWidth = this.width || safeW;
    const prevBasketRatio =
      prevWidth > 0 ? (this.basket.x + this.basket.width / 2) / prevWidth : 0.5;

    this.width = safeW;
    this.height = safeH;
    this.groundY = Math.round(safeH - Math.max(44, Math.min(72, safeH * 0.095)));

    this.canvas.width = Math.round(safeW * dpr);
    this.canvas.height = Math.round(safeH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const responsiveBasketW = Math.round(Math.max(96, Math.min(134, safeW * 0.115)));
    const responsiveBasketH = Math.round(responsiveBasketW * 0.36);
    this.basket.baseWidth = responsiveBasketW;
    this.basket.width = this.getTargetBasketWidth();
    this.basket.height = responsiveBasketH;
    this.basket.y = this.groundY - this.basket.height + 2;
    this.basket.maxSpeed = Math.max(540, Math.min(820, safeW * 0.62));
    this.basket.x = this.clampBasketX(prevBasketRatio * safeW - this.basket.width / 2);

    this.lastSpawnX = Math.max(40, Math.min(this.width - 40, this.lastSpawnX));
  }

  public selectStartLevel(level: number): void {
    const clamped = Math.max(1, Math.min(this.highestUnlockedLevel, Math.floor(level)));
    if (clamped === this.selectedStartLevel && this.currentLevel === clamped) return;

    this.sound.playUiClick();
    this.selectedStartLevel = clamped;
    this.currentLevel = clamped;
    this.transitionToLevelTheme(clamped);
    this.emitHud();
  }

  public returnToTitle(): void {
    this.sound.playUiClick();
    this.clearHeldInputs();
    this.fallingObjects = [];
    this.telegraphs = [];
    this.floatingTexts = [];
    this.pendingDoubleDrop = null;
    this.levelBanner = null;
    this.levelCompleteInfo = null;
    this.wideRemaining = 0;
    this.slowRemaining = 0;
    this.stunRemaining = 0;
    this.chillRemaining = 0;
    this.windForce = 0;
    this.basket.width = this.basket.baseWidth;
    this.selectedStartLevel = Math.min(this.selectedStartLevel, this.highestUnlockedLevel);
    this.currentLevel = this.selectedStartLevel;
    this.transitionToLevelTheme(this.selectedStartLevel);
    this.phase = 'TITLE';
    this.emitHud();
  }

  /**
   * Completely resets game progress: clears saved high score and re-locks Levels 2–5,
   * returning cleanly to the Title Screen with only Level 1 unlocked.
   */
  public resetAllProgress(): void {
    this.sound.playUiClick();
    this.clearStoredProgress();

    this.highestUnlockedLevel = 1;
    this.selectedStartLevel = 1;
    this.currentLevel = 1;
    this.bestScore = 0;
    this.score = 0;
    this.lives = MAX_LIVES;
    this.streak = 0;
    this.bestStreak = 0;
    this.levelCatches = 0;
    this.congratulationsReached = false;
    this.campaignVictoryReached = false;

    this.clearHeldInputs();
    this.fallingObjects = [];
    this.telegraphs = [];
    this.floatingTexts = [];
    this.pendingDoubleDrop = null;
    this.levelBanner = null;
    this.levelCompleteInfo = null;
    this.wideRemaining = 0;
    this.slowRemaining = 0;
    this.stunRemaining = 0;
    this.chillRemaining = 0;
    this.lifeHeartCooldown = 0;
    this.windForce = 0;
    this.missFlashAlpha = 0;
    this.catchFlashAlpha = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.shakeX = 0;
    this.shakeY = 0;

    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }

    this.basket.width = this.basket.baseWidth;
    this.basket.x = this.width / 2 - this.basket.width / 2;
    this.basket.vx = 0;
    this.basket.tilt = 0;
    this.transitionToLevelTheme(1);
    this.phase = 'TITLE';
    this.emitHud();
  }

  public startGame(): void {
    this.sound.playUiClick();
    this.resetRunState();
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public restartGame(): void {
    this.sound.playUiClick();
    this.resetRunState();
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.sound.playUiClick();
      this.phase = 'PAUSED';
      this.clearHeldInputs();
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.sound.playUiClick();
      this.phase = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud();
    }
  }

  public continueAfterCongratulations(): void {
    if (this.phase !== 'CONGRATULATIONS') return;
    this.sound.playUiClick();
    this.phase = 'PLAYING';
    this.lastTimestamp = performance.now();

    // If the 50th point also completed the current level, immediately trigger its clear modal
    const cfg = getLevelConfig(this.currentLevel);
    if (this.levelCatches >= cfg.targetCatches) {
      this.advanceLevelIfCleared();
    }
    this.emitHud();
  }

  public continueEndlessMode(): void {
    if (this.phase !== 'CAMPAIGN_VICTORY') return;
    this.sound.playUiClick();
    this.levelBanner = {
      level: MAX_LEVEL,
      name: 'Endless Starlight',
      hint: 'All 5 levels cleared — chase your highest score!',
      newlyUnlocked: false,
      remaining: LEVEL_BANNER_DURATION,
    };
    this.phase = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  public proceedToNextLevel(): void {
    if (this.phase !== 'LEVEL_COMPLETE' || !this.levelCompleteInfo) return;
    const { nextLevel, newlyUnlocked } = this.levelCompleteInfo;

    this.sound.playUiClick();
    this.currentLevel = nextLevel;
    this.selectedStartLevel = nextLevel;
    this.levelCatches = 0;
    this.levelCompleteInfo = null;

    this.fallingObjects = [];
    this.telegraphs = [];
    this.pendingDoubleDrop = null;
    this.stunRemaining = 0;
    this.chillRemaining = 0;
    this.spawnTimer = 0.45;
    this.clearHeldInputs();

    this.transitionToLevelTheme(nextLevel);
    const nextCfg = getLevelConfig(nextLevel);
    this.levelBanner = {
      level: nextCfg.level,
      name: nextCfg.name,
      hint: nextCfg.bannerHint,
      newlyUnlocked,
      remaining: LEVEL_BANNER_DURATION,
    };

    this.phase = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  public toggleMuted(): void {
    this.sound.toggleMuted();
    if (!this.sound.isMuted()) {
      this.sound.playUiClick();
    }
    this.emitHud();
  }

  public toggleHitboxes(): void {
    this.showHitboxes = !this.showHitboxes;
    this.sound.playUiClick();
    this.emitHud();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  private transitionToLevelTheme(level: number, instant = false): void {
    const nextTheme = getLevelConfig(level).theme;
    if (instant || this.reducedMotion) {
      this.fromTheme = nextTheme;
      this.targetTheme = nextTheme;
      this.currentTheme = nextTheme;
      this.themeBlendProgress = 1;
      return;
    }
    this.fromTheme = this.currentTheme;
    this.targetTheme = nextTheme;
    this.themeBlendProgress = 0;
  }

  private resetRunState(): void {
    this.score = 0;
    this.lives = MAX_LIVES;
    this.streak = 0;
    this.bestStreak = 0;
    this.congratulationsReached = false;
    this.campaignVictoryReached = false;
    this.currentLevel = Math.max(1, Math.min(this.highestUnlockedLevel, this.selectedStartLevel));
    this.levelCatches = 0;
    this.transitionToLevelTheme(this.currentLevel, true);

    const cfg = getLevelConfig(this.currentLevel);
    this.levelBanner = {
      level: cfg.level,
      name: cfg.name,
      hint: cfg.bannerHint,
      newlyUnlocked: false,
      remaining: 2.0,
    };

    this.fallingObjects = [];
    this.telegraphs = [];
    this.floatingTexts = [];
    this.pendingDoubleDrop = null;
    this.levelCompleteInfo = null;
    this.spawnTimer = 0.45;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.missFlashAlpha = 0;
    this.catchFlashAlpha = 0;
    this.powerUpCooldown = 4.5;
    this.lifeHeartCooldown = 0;
    this.wideRemaining = 0;
    this.slowRemaining = 0;
    this.stunRemaining = 0;
    this.chillRemaining = 0;
    this.hudSyncTimer = 0;
    this.windForce = 0;
    this.windPhase = Math.random() * Math.PI * 2;
    this.clearHeldInputs();

    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }

    this.basket.width = this.basket.baseWidth;
    this.basket.x = this.width / 2 - this.basket.width / 2;
    this.basket.vx = 0;
    this.basket.tilt = 0;
    this.basket.scaleX = 1;
    this.basket.scaleY = 1;
    this.basket.scaleVelX = 0;
    this.basket.scaleVelY = 0;
    this.basket.catchGlow = 0;
    this.lastSpawnX = this.width / 2;
  }

  private initScenery(): void {
    this.clouds = [
      { x: this.width * 0.14, y: this.height * 0.16, scale: 1.05, speed: 14, opacity: 0.84 },
      { x: this.width * 0.48, y: this.height * 0.11, scale: 0.78, speed: 9.5, opacity: 0.74 },
      { x: this.width * 0.76, y: this.height * 0.24, scale: 0.92, speed: 12, opacity: 0.78 },
      { x: this.width * 0.94, y: this.height * 0.14, scale: 0.68, speed: 8, opacity: 0.66 },
    ];

    this.motes = [];
    for (let i = 0; i < 20; i++) {
      this.motes.push({
        x: Math.random() * this.width,
        y: Math.random() * (this.groundY - 40),
        radius: 1.6 + Math.random() * 2.2,
        speedY: 8 + Math.random() * 14,
        driftPhase: Math.random() * Math.PI * 2,
        alpha: 0.28 + Math.random() * 0.42,
      });
    }

    this.stars = [];
    for (let i = 0; i < 42; i++) {
      this.stars.push({
        xRatio: 0.03 + Math.random() * 0.94,
        yRatio: 0.04 + Math.random() * 0.92,
        radius: i % 6 === 0 ? 2.6 : 1.1 + Math.random() * 1.1,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.8 + Math.random() * 2.4,
      });
    }

    this.windStreaks = [];
    for (let i = 0; i < 12; i++) {
      this.windStreaks.push({
        x: Math.random() * this.width,
        y: 80 + Math.random() * Math.max(120, this.groundY - 140),
        length: 64 + Math.random() * 76,
        speedScale: 0.8 + Math.random() * 0.55,
        alpha: 0.4 + Math.random() * 0.45,
      });
    }
  }

  private getSpeedMultiplier(): number {
    const cfg = getLevelConfig(this.currentLevel);
    const levelBase = cfg.baseVy / 195;
    const levelProgress = Math.min(1, this.levelCatches / cfg.targetCatches);
    const endlessCatches = Math.max(0, this.levelCatches - cfg.targetCatches);
    const intraLevelRamp = levelProgress * 0.24 + Math.min(0.45, endlessCatches * 0.009);
    const raw = levelBase + intraLevelRamp;
    const effective = this.slowRemaining > 0 ? raw * SLOW_TIME_FALL_SCALE : raw;
    return Number(effective.toFixed(2));
  }

  private getTargetBasketWidth(): number {
    if (this.wideRemaining > 0) {
      return Math.min(this.basket.baseWidth * 2, Math.max(this.basket.baseWidth + 40, this.width * 0.44));
    }
    return this.basket.baseWidth;
  }

  private getSpawnInterval(): number {
    const cfg = getLevelConfig(this.currentLevel);
    const levelProgress = Math.min(1, this.levelCatches / cfg.targetCatches);
    const endlessCatches = Math.max(0, this.levelCatches - cfg.targetCatches);
    const extraTighten = levelProgress * 0.1 + Math.min(0.14, endlessCatches * 0.003);
    return Math.max(0.44, cfg.spawnInterval - extraTighten);
  }

  private clampBasketX(x: number): number {
    const margin = 14;
    return Math.max(margin, Math.min(this.width - this.basket.width - margin, x));
  }

  private hasActiveFallingPowerUp(): boolean {
    for (let i = 0; i < this.fallingObjects.length; i++) {
      if (isPowerUpKind(this.fallingObjects[i].kind)) return true;
    }
    for (let i = 0; i < this.telegraphs.length; i++) {
      if (isPowerUpKind(this.telegraphs[i].kind)) return true;
    }
    return false;
  }

  private hasActiveFallingLifeHeart(): boolean {
    for (let i = 0; i < this.fallingObjects.length; i++) {
      if (this.fallingObjects[i].kind === 'powerup_life') return true;
    }
    for (let i = 0; i < this.telegraphs.length; i++) {
      if (this.telegraphs[i].kind === 'powerup_life') return true;
    }
    return false;
  }

  private countActiveHazards(): number {
    let count = 0;
    for (let i = 0; i < this.fallingObjects.length; i++) {
      if (isHazardKind(this.fallingObjects[i].kind)) count++;
    }
    for (let i = 0; i < this.telegraphs.length; i++) {
      if (isHazardKind(this.telegraphs[i].kind)) count++;
    }
    return count;
  }

  private queueFallingObject(forcedAnchorX?: number, forceRegular = false): void {
    const cfg = getLevelConfig(this.currentLevel);
    const baseSize = Math.round(Math.max(36, Math.min(44, this.width * 0.036)));

    let kind: FallingObjectKind;
    if (forceRegular) {
      kind = OBJECT_KINDS[Math.floor(Math.random() * OBJECT_KINDS.length)];
    } else {
      // Rare Falling Heart appears on any level whenever the player has lost at least 1 life
      const canSpawnLifeHeart =
        this.lives < MAX_LIVES &&
        this.lifeHeartCooldown <= 0 &&
        !this.hasActiveFallingLifeHeart() &&
        Math.random() < 0.34;

      const canSpawnPowerUp =
        !canSpawnLifeHeart &&
        cfg.allowPowerUps &&
        this.powerUpCooldown <= 0 &&
        !this.hasActiveFallingPowerUp() &&
        Math.random() < 0.2;

      const canSpawnHazard =
        !canSpawnLifeHeart &&
        !canSpawnPowerUp &&
        cfg.hazardChance > 0 &&
        cfg.allowedHazards.length > 0 &&
        this.countActiveHazards() < 2 &&
        Math.random() < cfg.hazardChance;

      if (canSpawnLifeHeart) {
        kind = 'powerup_life';
        this.lifeHeartCooldown = 10.5 + Math.random() * 4.5;
      } else if (canSpawnPowerUp) {
        kind = POWERUP_KINDS[Math.floor(Math.random() * POWERUP_KINDS.length)];
        this.powerUpCooldown = 9.5 + Math.random() * 5.5;
      } else if (canSpawnHazard) {
        kind = cfg.allowedHazards[Math.floor(Math.random() * cfg.allowedHazards.length)];
      } else {
        kind = OBJECT_KINDS[Math.floor(Math.random() * OBJECT_KINDS.length)];
      }
    }

    const isPowerUp = isPowerUpKind(kind);
    const isHazard = isHazardKind(kind);
    const size = isPowerUp
      ? Math.round(baseSize * 1.12)
      : kind === 'hazard_thunder'
        ? Math.round(baseSize * 1.18)
        : isHazard
          ? Math.round(baseSize * 1.04)
          : baseSize;
    const margin = Math.max(28, size);
    const usableW = Math.max(80, this.width - margin * 2 - size);

    let spawnX: number;
    if (forcedAnchorX !== undefined) {
      const offset = (Math.random() < 0.5 ? -1 : 1) * (size * 1.7 + Math.random() * 78);
      spawnX = Math.max(margin, Math.min(this.width - margin - size, forcedAnchorX + offset));
    } else if (isHazard) {
      // Keep hazards spaced away from the most recent catchable object for fair dodging
      let candidate = margin + Math.random() * usableW;
      if (Math.abs(candidate - this.lastSpawnX) < size * 2.2) {
        candidate =
          candidate > this.width / 2
            ? Math.max(margin, this.lastSpawnX - size * 3)
            : Math.min(this.width - margin - size, this.lastSpawnX + size * 3);
      }
      spawnX = candidate;
    } else {
      const maxReachableSpan = Math.min(usableW, this.basket.maxSpeed * this.getSpawnInterval() * 0.72);
      const minX = Math.max(margin, this.lastSpawnX - maxReachableSpan);
      const maxX = Math.min(this.width - margin - size, this.lastSpawnX + maxReachableSpan);
      spawnX =
        maxX > minX
          ? minX + Math.random() * (maxX - minX)
          : margin + Math.random() * usableW;
      this.lastSpawnX = spawnX;
    }

    const levelProgress = Math.min(1, this.levelCatches / cfg.targetCatches);
    const endlessCatches = Math.max(0, this.levelCatches - cfg.targetCatches);
    const levelVy =
      (cfg.baseVy + levelProgress * 48 + Math.min(110, endlessCatches * 2.2)) *
      (0.94 + Math.random() * 0.14);
    const adjustedVy = isPowerUp
      ? levelVy * 0.85
      : kind === 'hazard_thunder'
        ? levelVy * 0.92
        : isHazard
          ? levelVy * 1.05
          : levelVy;
    const clampedVy = Math.min(600, adjustedVy);

    this.telegraphs.push({
      x: spawnX,
      kind,
      timer: 0,
      duration: isHazard ? 0.52 : isPowerUp ? 0.46 : Math.max(0.24, 0.4 - this.currentLevel * 0.025),
      size,
      vy: clampedVy,
    });

    if (
      !forceRegular &&
      !isHazard &&
      !isPowerUp &&
      cfg.doubleDropChance > 0 &&
      !this.pendingDoubleDrop &&
      Math.random() < cfg.doubleDropChance
    ) {
      this.pendingDoubleDrop = {
        timer: 0.28,
        anchorX: spawnX,
      };
    }
  }

  private spawnAmbientTitleObject(): void {
    if (this.fallingObjects.length >= 6) return;
    const size = 38;
    const kind = OBJECT_KINDS[Math.floor(Math.random() * OBJECT_KINDS.length)];
    const side = Math.random() < 0.5 ? 0 : 1;
    const x =
      side === 0
        ? 36 + Math.random() * Math.max(60, this.width * 0.24)
        : this.width * 0.72 + Math.random() * Math.max(60, this.width * 0.22);

    this.fallingObjects.push({
      id: this.nextObjectId++,
      x: Math.min(this.width - size - 20, x),
      y: -size - 10,
      size,
      vx: 0,
      vy: 115 + Math.random() * 45,
      kind,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 2.2,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleAmp: 14,
    });
  }

  /** Axis-Aligned Bounding Box (AABB) collision detection between falling object and basket */
  private checkAabbCollision(obj: FallingObject, basket: BasketState): boolean {
    const isHazard = isHazardKind(obj.kind);
    const padX = isHazard ? -6 : 6;
    const topOffset = isHazard ? 8 : 4;
    return (
      obj.x < basket.x + basket.width + padX &&
      obj.x + obj.size > basket.x - padX &&
      obj.y + obj.size > basket.y + topOffset &&
      obj.y < basket.y + basket.height
    );
  }

  private spawnParticleBurst(
    x: number,
    y: number,
    colors: string[],
    count: number,
    speedMin: number,
    speedMax: number,
    shape: 'circle' | 'diamond' | 'rect' = 'circle'
  ): void {
    if (this.reducedMotion) return;
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;

      const angle = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 18;
      p.y = y + (Math.random() - 0.5) * 8;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = shape === 'rect' ? 4 + Math.random() * 4 : 3 + Math.random() * 3.8;
      p.color = colors[Math.floor(Math.random() * colors.length)];
      p.alpha = 1;
      p.life = 0;
      p.maxLife = 0.48 + Math.random() * 0.36;
      p.gravity = shape === 'rect' ? 240 : 480;
      p.rotation = Math.random() * Math.PI * 2;
      p.rotationSpeed = (Math.random() - 0.5) * 9;
      p.shape = shape;
      spawned++;
    }
  }

  private spawnCelebrationConfetti(): void {
    const confettiColors = ['#fde047', '#f97316', '#ef4444', '#a855f7', '#22c55e', '#38bdf8'];
    this.spawnParticleBurst(this.width * 0.25, this.height * 0.45, confettiColors, 36, 180, 440, 'rect');
    this.spawnParticleBurst(this.width * 0.75, this.height * 0.45, confettiColors, 36, 180, 440, 'rect');
    this.spawnParticleBurst(this.width * 0.5, this.height * 0.35, confettiColors, 40, 140, 380, 'diamond');
  }

  private triggerShake(intensity: number, duration: number): void {
    if (this.reducedMotion) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  /**
   * Handles touching an uncatchable level-specific hazard:
   * - Level 3+ Thunder Cloud: stuns the basket (freezes movement for 1.6s)
   * - Level 4+ Spiky Orb: deducts 1 life with explosive impact
   * - Level 5 Frost Meteor: chills the basket (slows movement speed for 3.5s)
   */
  private handleHazardTouch(obj: FallingObject, hazardKind: HazardKind): void {
    this.streak = 0;
    const hitX = Math.max(72, Math.min(this.width - 72, obj.x + obj.size / 2));

    if (hazardKind === 'hazard_thunder') {
      this.stunRemaining = THUNDER_STUN_DURATION;
      this.basket.vx = 0;
      this.basket.tilt = 0;
      this.basket.scaleX = 0.92;
      this.basket.scaleY = 1.1;
      this.hitstopTimer = 0.045;
      this.triggerShake(7.5, 0.22);
      this.sound.playThunderStun();

      this.spawnParticleBurst(
        obj.x + obj.size / 2,
        this.basket.y + 6,
        ['#facc15', '#fef08a', '#38bdf8', '#1e293b'],
        24,
        100,
        290,
        'diamond'
      );

      this.floatingTexts.push({
        x: hitX,
        y: this.basket.y - 20,
        vy: -60,
        text: 'STUNNED!',
        subtext: 'Thunder Cloud',
        color: '#fef08a',
        life: 0,
        maxLife: 1.15,
        scale: 1.15,
      });

      this.emitHud();
      return;
    }

    if (hazardKind === 'hazard_frost') {
      this.chillRemaining = FROST_CHILL_DURATION;
      this.basket.scaleX = 0.93;
      this.basket.scaleY = 1.08;
      this.hitstopTimer = 0.035;
      this.triggerShake(5.5, 0.16);
      this.sound.playFrostChill();

      this.spawnParticleBurst(
        obj.x + obj.size / 2,
        this.basket.y + 6,
        ['#38bdf8', '#bae6fd', '#ffffff', '#0284c7'],
        24,
        90,
        260,
        'diamond'
      );

      this.floatingTexts.push({
        x: hitX,
        y: this.basket.y - 20,
        vy: -58,
        text: 'CHILLED!',
        subtext: 'Slow Basket',
        color: '#bae6fd',
        life: 0,
        maxLife: 1.15,
        scale: 1.12,
      });

      this.emitHud();
      return;
    }

    // hazard_thorn (Spiky Orb): costs 1 life
    this.lives = Math.max(0, this.lives - 1);
    this.lifeHeartCooldown = Math.min(this.lifeHeartCooldown, 3.2);
    this.missFlashAlpha = 0.62;
    this.hitstopTimer = 0.065;
    this.triggerShake(11.5, 0.28);

    this.basket.scaleX = 0.86;
    this.basket.scaleY = 1.16;
    this.basket.scaleVelX = 0;
    this.basket.scaleVelY = 0;

    this.spawnParticleBurst(
      obj.x + obj.size / 2,
      this.basket.y + 8,
      ['#ef4444', '#f97316', '#1e293b', '#fde047'],
      28,
      110,
      320,
      'diamond'
    );

    this.floatingTexts.push({
      x: hitX,
      y: this.basket.y - 18,
      vy: -64,
      text: 'SPIKE HIT!',
      subtext: '-1 Life',
      color: '#fca5a5',
      life: 0,
      maxLife: 1.05,
      scale: 1.12,
    });

    if (this.lives <= 0) {
      this.phase = 'GAME_OVER';
      this.clearHeldInputs();
      this.sound.playGameOver();
    } else {
      this.sound.playHazardHit();
    }

    this.emitHud();
  }

  private advanceLevelIfCleared(): void {
    const completedCfg = getLevelConfig(this.currentLevel);
    if (this.levelCatches < completedCfg.targetCatches) return;

    if (this.currentLevel < MAX_LEVEL) {
      const nextLevel = this.currentLevel + 1;
      const nextCfg = getLevelConfig(nextLevel);
      const newlyUnlocked = nextLevel > this.highestUnlockedLevel;

      if (newlyUnlocked) {
        this.highestUnlockedLevel = nextLevel;
        this.saveUnlockedLevel(nextLevel);
      }

      // Highlight the unlocked next level if the player chooses to return to Home Page
      this.selectedStartLevel = nextLevel;
      this.levelCompleteInfo = {
        completedLevel: completedCfg.level,
        completedLevelName: completedCfg.name,
        nextLevel: nextCfg.level,
        nextLevelName: nextCfg.name,
        nextLevelFeature: nextCfg.featureSummary,
        nextLevelTargetCatches: nextCfg.targetCatches,
        newlyUnlocked,
      };

      this.levelBanner = null;
      this.fallingObjects = [];
      this.telegraphs = [];
      this.pendingDoubleDrop = null;
      this.clearHeldInputs();
      this.phase = 'LEVEL_COMPLETE';

      this.spawnCelebrationConfetti();
      this.sound.playLevelUp();
    } else if (!this.campaignVictoryReached) {
      this.campaignVictoryReached = true;
      this.levelBanner = null;
      this.fallingObjects = [];
      this.telegraphs = [];
      this.pendingDoubleDrop = null;
      this.clearHeldInputs();
      this.phase = 'CAMPAIGN_VICTORY';

      this.spawnCelebrationConfetti();
      this.sound.playCongratulations();
    }
  }

  private handleCatch(obj: FallingObject): void {
    // Hazards can NEVER be caught for points — touching them triggers their hazard effect
    if (isHazardKind(obj.kind)) {
      this.handleHazardTouch(obj, obj.kind);
      return;
    }

    const isPowerUp = isPowerUpKind(obj.kind);

    this.score += 1;
    this.levelCatches += 1;
    this.streak += 1;
    if (this.streak > this.bestStreak) {
      this.bestStreak = this.streak;
    }
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.saveBestScore(this.bestScore);
    }

    this.basket.scaleX = isPowerUp ? 1.22 : 1.15;
    this.basket.scaleY = isPowerUp ? 0.8 : 0.85;
    this.basket.scaleVelX = 0;
    this.basket.scaleVelY = 0;
    this.basket.catchGlow = 1;
    this.catchFlashAlpha = isPowerUp ? 0.62 : 0.42;

    const accent = getObjectAccentColor(obj.kind);
    this.spawnParticleBurst(
      obj.x + obj.size / 2,
      this.basket.y + 6,
      isPowerUp ? [accent, '#fef08a', '#ffffff', '#e0f2fe'] : [accent, '#fef08a', '#ffffff'],
      isPowerUp ? 26 : 14,
      isPowerUp ? 120 : 90,
      isPowerUp ? 320 : 250,
      isPowerUp || obj.kind === 'star' || obj.kind === 'gem' ? 'diamond' : 'circle'
    );

    if (isPowerUpKind(obj.kind)) {
      if (obj.kind === 'powerup_life') {
        const regainedLife = this.lives < MAX_LIVES;
        if (regainedLife) {
          this.lives = Math.min(MAX_LIVES, this.lives + 1);
        } else {
          // Already at full hearts: award +1 extra bonus score so the catch still feels great
          this.score += 1;
          if (this.score > this.bestScore) {
            this.bestScore = this.score;
            this.saveBestScore(this.bestScore);
          }
        }
        this.triggerShake(4.2, 0.14);
        this.sound.playLifeRegain();
        this.spawnParticleBurst(
          obj.x + obj.size / 2,
          this.basket.y + 4,
          ['#f43f5e', '#fb7185', '#fef08a', '#ffffff'],
          24,
          110,
          310,
          'diamond'
        );

        this.floatingTexts.push({
          x: Math.max(78, Math.min(this.width - 78, obj.x + obj.size / 2)),
          y: this.basket.y - 20,
          vy: -76,
          text: regainedLife ? '+1 LIFE!' : 'FULL HEARTS!',
          subtext: regainedLife ? 'Heart Restored · +1' : 'Bonus +2',
          color: '#fda4af',
          life: 0,
          maxLife: 1.25,
          scale: 1.18,
        });
      } else {
        if (obj.kind === 'powerup_wide') {
          this.wideRemaining = WIDE_BASKET_DURATION;
        } else {
          this.slowRemaining = SLOW_TIME_DURATION;
        }
        this.triggerShake(4.2, 0.14);
        this.sound.playPowerUp(obj.kind);

        this.floatingTexts.push({
          x: Math.max(78, Math.min(this.width - 78, obj.x + obj.size / 2)),
          y: this.basket.y - 20,
          vy: -76,
          text: obj.kind === 'powerup_wide' ? 'WIDE BASKET!' : 'SLOW TIME!',
          subtext: obj.kind === 'powerup_wide' ? '2x Width · +1' : 'Slow Motion · +1',
          color: obj.kind === 'powerup_wide' ? '#6ee7b7' : '#7dd3fc',
          life: 0,
          maxLife: 1.2,
          scale: 1.16,
        });
      }
    } else {
      // Every 10-catch streak also restores 1 lost life if below max lives
      const streakHealed = this.streak > 0 && this.streak % 10 === 0 && this.lives < MAX_LIVES;
      if (streakHealed) {
        this.lives = Math.min(MAX_LIVES, this.lives + 1);
        this.triggerShake(4.2, 0.14);
        this.sound.playLifeRegain();
        this.spawnParticleBurst(
          obj.x + obj.size / 2,
          this.basket.y + 4,
          ['#f43f5e', '#fb7185', '#fef08a', '#ffffff'],
          24,
          110,
          300,
          'diamond'
        );
        this.floatingTexts.push({
          x: Math.max(78, Math.min(this.width - 78, obj.x + obj.size / 2)),
          y: this.basket.y - 18,
          vy: -74,
          text: '+1 LIFE!',
          subtext: `${this.streak} STREAK BONUS!`,
          color: '#fda4af',
          life: 0,
          maxLife: 1.2,
          scale: 1.18,
        });
      } else {
        const isStreakMilestone = this.streak > 0 && this.streak % 5 === 0;
        this.floatingTexts.push({
          x: obj.x + obj.size / 2,
          y: this.basket.y - 14,
          vy: -68,
          text: '+1',
          subtext: isStreakMilestone ? `${this.streak} STREAK!` : undefined,
          color: isStreakMilestone ? '#fef08a' : '#ffffff',
          life: 0,
          maxLife: isStreakMilestone ? 0.95 : 0.72,
          scale: isStreakMilestone ? 1.18 : 1,
        });

        if (isStreakMilestone) {
          this.triggerShake(3.2, 0.12);
        }

        this.sound.playCatch(this.streak);
      }
    }

    if (this.score >= GOAL_SCORE && !this.congratulationsReached) {
      this.congratulationsReached = true;
      this.phase = 'CONGRATULATIONS';
      this.clearHeldInputs();
      this.hitstopTimer = 0.04;
      this.spawnCelebrationConfetti();
      this.sound.playCongratulations();
    } else {
      this.advanceLevelIfCleared();
    }

    this.emitHud();
  }

  private handleMiss(obj: FallingObject): void {
    // Dodging any level-specific hazard dissipates it safely on the meadow with NO penalty!
    if (isHazardKind(obj.kind)) {
      const puffColors =
        obj.kind === 'hazard_thunder'
          ? ['#475569', '#fde047', '#cbd5e1']
          : obj.kind === 'hazard_frost'
            ? ['#38bdf8', '#e0f2fe', '#ffffff']
            : ['#64748b', '#94a3b8', '#fca5a5'];
      this.spawnParticleBurst(obj.x + obj.size / 2, this.groundY - 2, puffColors, 10, 45, 130, 'circle');
      return;
    }

    if (isPowerUpKind(obj.kind)) {
      const accent = getObjectAccentColor(obj.kind);
      this.spawnParticleBurst(
        obj.x + obj.size / 2,
        this.groundY - 4,
        [accent, '#ffffff'],
        10,
        40,
        120,
        'diamond'
      );
      return;
    }

    this.lives = Math.max(0, this.lives - 1);
    this.lifeHeartCooldown = Math.min(this.lifeHeartCooldown, 3.2);
    this.streak = 0;
    this.missFlashAlpha = 0.5;
    this.hitstopTimer = 0.05;
    this.triggerShake(8.5, 0.24);

    this.spawnParticleBurst(
      obj.x + obj.size / 2,
      this.groundY,
      ['#f87171', '#fca5a5', '#dcfce7', '#86efac'],
      16,
      70,
      200,
      'circle'
    );

    this.floatingTexts.push({
      x: Math.max(52, Math.min(this.width - 52, obj.x + obj.size / 2)),
      y: this.groundY - 22,
      vy: -48,
      text: '-1 LIFE',
      color: '#fecaca',
      life: 0,
      maxLife: 0.85,
      scale: 0.96,
    });

    if (this.lives <= 0) {
      this.phase = 'GAME_OVER';
      this.clearHeldInputs();
      this.sound.playGameOver();
    } else {
      this.sound.playMiss();
    }

    this.emitHud();
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.elapsedTime += dt;

    if (this.themeBlendProgress < 1) {
      this.themeBlendProgress = Math.min(1, this.themeBlendProgress + dt / THEME_TRANSITION_DURATION);
      this.currentTheme = interpolateTheme(this.fromTheme, this.targetTheme, this.themeBlendProgress);
    }

    const cloudWindBonus = this.windForce * 0.22;
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.x += (c.speed + cloudWindBonus) * dt;
      if (c.x - 95 * c.scale > this.width) {
        c.x = -95 * c.scale;
      } else if (c.x + 95 * c.scale < 0) {
        c.x = this.width + 95 * c.scale;
      }
    }

    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      m.y -= m.speedY * dt;
      m.x += (Math.sin(this.elapsedTime * 1.4 + m.driftPhase) * 12 + this.windForce * 0.35) * dt;
      if (m.y < -10) {
        m.y = this.groundY - 10;
        m.x = Math.random() * this.width;
      }
      if (m.x > this.width + 10) m.x = -10;
      if (m.x < -10) m.x = this.width + 10;
    }

    if (Math.abs(this.windForce) > 8) {
      for (let i = 0; i < this.windStreaks.length; i++) {
        const w = this.windStreaks[i];
        w.x += this.windForce * 2.6 * w.speedScale * dt;
        if (this.windForce > 0 && w.x > this.width + 40) {
          w.x = -w.length - 20;
          w.y = 80 + Math.random() * Math.max(120, this.groundY - 140);
        } else if (this.windForce < 0 && w.x < -w.length - 40) {
          w.x = this.width + 20;
          w.y = 80 + Math.random() * Math.max(120, this.groundY - 140);
        }
      }
    }

    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    if (this.missFlashAlpha > 0) {
      this.missFlashAlpha = Math.max(0, this.missFlashAlpha - dt * 1.5);
    }
    if (this.catchFlashAlpha > 0) {
      this.catchFlashAlpha = Math.max(0, this.catchFlashAlpha - dt * 2.4);
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer / 0.24;
      const mag = this.shakeIntensity * Math.min(1, decay);
      this.shakeX = (Math.random() * 2 - 1) * mag;
      this.shakeY = (Math.random() * 2 - 1) * mag;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeIntensity = 0;
    }

    const stiffness = 240;
    const damping = 16;
    this.basket.scaleVelX += ((1 - this.basket.scaleX) * stiffness - this.basket.scaleVelX * damping) * dt;
    this.basket.scaleVelY += ((1 - this.basket.scaleY) * stiffness - this.basket.scaleVelY * damping) * dt;
    this.basket.scaleX += this.basket.scaleVelX * dt;
    this.basket.scaleY += this.basket.scaleVelY * dt;
    if (this.basket.catchGlow > 0) {
      this.basket.catchGlow = Math.max(0, this.basket.catchGlow - dt * 3.2);
    }

    if (this.phase === 'TITLE') {
      this.windForce += (0 - this.windForce) * Math.min(1, dt * 4);
      this.basket.x =
        this.width / 2 - this.basket.width / 2 + Math.sin(this.elapsedTime * 0.9) * Math.min(72, this.width * 0.08);
      this.basket.tilt = Math.cos(this.elapsedTime * 0.9) * 0.035;

      this.titleAmbientSpawnTimer += dt;
      if (this.titleAmbientSpawnTimer >= 1.15) {
        this.titleAmbientSpawnTimer = 0;
        this.spawnAmbientTitleObject();
      }

      for (let i = this.fallingObjects.length - 1; i >= 0; i--) {
        const obj = this.fallingObjects[i];
        obj.y += obj.vy * dt;
        obj.rotation += obj.rotationSpeed * dt;
        obj.x += Math.sin(this.elapsedTime * 1.8 + obj.wobblePhase) * obj.wobbleAmp * dt;
        if (obj.y > this.groundY + 10) {
          this.fallingObjects.splice(i, 1);
        }
      }
      return;
    }

    if (this.phase !== 'PLAYING') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    const cfg = getLevelConfig(this.currentLevel);

    // 0. Update live banner, power-ups, hazard debuffs, wind gusts & basket width
    let needsHudSync = false;

    if (this.levelBanner) {
      this.levelBanner.remaining -= dt;
      if (this.levelBanner.remaining <= 0) {
        this.levelBanner = null;
        needsHudSync = true;
      }
    }

    if (this.powerUpCooldown > 0) {
      this.powerUpCooldown = Math.max(0, this.powerUpCooldown - dt);
    }
    if (this.lifeHeartCooldown > 0) {
      this.lifeHeartCooldown = Math.max(0, this.lifeHeartCooldown - dt);
    }

    const hadActiveTimers =
      this.wideRemaining > 0 ||
      this.slowRemaining > 0 ||
      this.stunRemaining > 0 ||
      this.chillRemaining > 0;

    if (this.wideRemaining > 0) {
      this.wideRemaining = Math.max(0, this.wideRemaining - dt);
    }
    if (this.slowRemaining > 0) {
      this.slowRemaining = Math.max(0, this.slowRemaining - dt);
    }
    if (this.stunRemaining > 0) {
      this.stunRemaining = Math.max(0, this.stunRemaining - dt);
    }
    if (this.chillRemaining > 0) {
      this.chillRemaining = Math.max(0, this.chillRemaining - dt);
    }

    if (cfg.windMaxForce > 0) {
      this.windPhase += dt * 0.58;
      const rawWave = Math.sin(this.windPhase);
      const shaped =
        Math.abs(rawWave) < 0.25 ? 0 : Math.sign(rawWave) * ((Math.abs(rawWave) - 0.25) / 0.75);
      const targetWind = shaped * cfg.windMaxForce;
      this.windForce += (targetWind - this.windForce) * Math.min(1, dt * 2.5);
    } else {
      this.windForce += (0 - this.windForce) * Math.min(1, dt * 3);
    }

    const targetBasketWidth = this.getTargetBasketWidth();
    if (Math.abs(this.basket.width - targetBasketWidth) > 0.25) {
      const prevCenterX = this.basket.x + this.basket.width / 2;
      this.basket.width += (targetBasketWidth - this.basket.width) * Math.min(1, dt * 11);
      this.basket.x = this.clampBasketX(prevCenterX - this.basket.width / 2);
    } else {
      this.basket.width = targetBasketWidth;
    }

    const hasActiveTimers =
      this.wideRemaining > 0 ||
      this.slowRemaining > 0 ||
      this.stunRemaining > 0 ||
      this.chillRemaining > 0;

    if (hasActiveTimers || cfg.windMaxForce > 0) {
      this.hudSyncTimer += dt;
      if (this.hudSyncTimer >= 0.1) {
        this.hudSyncTimer = 0;
        needsHudSync = true;
      }
    } else if (hadActiveTimers) {
      this.hudSyncTimer = 0;
      needsHudSync = true;
    }

    if (needsHudSync) {
      this.emitHud();
    }

    // 1. Responsive basket movement (frozen if stunned by Thunder Cloud; slowed if chilled by Frost Meteor)
    this.updateBasketMovement(dt);

    // 2. Spawn cadence, Level 5 double-drop follow-up & windup telegraphs
    const spawnDt = this.slowRemaining > 0 ? dt * 0.72 : dt;
    this.spawnTimer += spawnDt;
    if (this.spawnTimer >= this.getSpawnInterval()) {
      this.spawnTimer = 0;
      this.queueFallingObject();
    }

    if (this.pendingDoubleDrop) {
      this.pendingDoubleDrop.timer -= spawnDt;
      if (this.pendingDoubleDrop.timer <= 0) {
        const anchorX = this.pendingDoubleDrop.anchorX;
        this.pendingDoubleDrop = null;
        this.queueFallingObject(anchorX, true);
      }
    }

    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tele = this.telegraphs[i];
      tele.timer += dt;
      if (tele.timer >= tele.duration) {
        const gentleSway =
          isPowerUpKind(tele.kind) || tele.kind === 'hazard_thunder'
            ? 24
            : cfg.allowSway && (tele.kind === 'star' || tele.kind === 'gem')
              ? Math.min(48, 22 + this.currentLevel * 5)
              : 0;
        this.fallingObjects.push({
          id: this.nextObjectId++,
          x: tele.x,
          y: -tele.size,
          size: tele.size,
          vx: 0,
          vy: tele.vy,
          kind: tele.kind,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: isHazardKind(tele.kind)
            ? (Math.random() < 0.5 ? -1 : 1) * 3.4
            : (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 1.6),
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleAmp: gentleSway,
        });
        this.telegraphs.splice(i, 1);
      }
    }

    // 3. Update falling objects & run AABB collision detection
    const fallTimeScale = this.slowRemaining > 0 ? SLOW_TIME_FALL_SCALE : 1;
    for (let i = this.fallingObjects.length - 1; i >= 0; i--) {
      const obj = this.fallingObjects[i];
      const effectiveFallScale = isPowerUpKind(obj.kind) ? Math.max(0.75, fallTimeScale) : fallTimeScale;
      obj.y += obj.vy * effectiveFallScale * dt;
      obj.rotation += obj.rotationSpeed * effectiveFallScale * dt;

      const swayVx =
        obj.wobbleAmp > 0
          ? Math.cos(this.elapsedTime * 3.2 + obj.wobblePhase) * obj.wobbleAmp * effectiveFallScale
          : 0;
      const windPush =
        this.windForce * (isHazardKind(obj.kind) ? 0.45 : 0.72) * effectiveFallScale;
      obj.vx = swayVx + windPush;

      if (obj.vx !== 0) {
        obj.x = Math.max(16, Math.min(this.width - obj.size - 16, obj.x + obj.vx * dt));
      }

      if (this.checkAabbCollision(obj, this.basket)) {
        this.fallingObjects.splice(i, 1);
        this.handleCatch(obj);
        if (this.phase !== 'PLAYING') {
          return;
        }
        continue;
      }

      if (obj.y + obj.size * 0.75 >= this.groundY + 12) {
        this.fallingObjects.splice(i, 1);
        this.handleMiss(obj);
        if (this.phase !== 'PLAYING') {
          return;
        }
      }
    }
  }

  private updateBasketMovement(dt: number): void {
    // Thunder Cloud stun immobilizes the basket completely while active
    if (this.stunRemaining > 0) {
      this.basket.vx = 0;
      this.basket.tilt += (0 - this.basket.tilt) * Math.min(1, dt * 16);
      return;
    }

    const speedScale = this.chillRemaining > 0 ? FROST_CHILL_SPEED_SCALE : 1;
    const effectiveMaxSpeed = this.basket.maxSpeed * speedScale;
    const dir = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);

    if (dir !== 0) {
      this.pointerTargetX = null;
      const targetVx = dir * effectiveMaxSpeed;
      const accel = 5400 * speedScale;
      if (this.basket.vx < targetVx) {
        this.basket.vx = Math.min(targetVx, this.basket.vx + accel * dt);
      } else {
        this.basket.vx = Math.max(targetVx, this.basket.vx - accel * dt);
      }
      this.basket.x = this.clampBasketX(this.basket.x + this.basket.vx * dt);
    } else if (this.pointerActive && this.pointerTargetX !== null) {
      const desiredX = this.clampBasketX(this.pointerTargetX - this.basket.width / 2);
      const diff = desiredX - this.basket.x;
      const maxStep = effectiveMaxSpeed * dt;
      const rawStep = diff * Math.min(1, dt * 24 * speedScale);
      const step = Math.max(-maxStep, Math.min(maxStep, rawStep));
      this.basket.vx = dt > 0 ? step / dt : 0;
      this.basket.x = this.clampBasketX(this.basket.x + step);
    } else {
      const decel = 6200;
      if (Math.abs(this.basket.vx) <= decel * dt) {
        this.basket.vx = 0;
      } else {
        this.basket.vx -= Math.sign(this.basket.vx) * decel * dt;
      }
      this.basket.x = this.clampBasketX(this.basket.x + this.basket.vx * dt);
    }

    const targetTilt = Math.max(-0.085, Math.min(0.085, (this.basket.vx / this.basket.maxSpeed) * 0.085));
    this.basket.tilt += (targetTilt - this.basket.tilt) * Math.min(1, dt * 16);
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotationSpeed * dt;
      p.alpha = 1 - p.life / p.maxLife;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const item = this.floatingTexts[i];
      item.life += dt;
      item.y += item.vy * dt;
      item.vy *= Math.pow(0.25, dt);
      if (item.life >= item.maxLife) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private render(): void {
    renderGameFrame(this.ctx, {
      width: this.width,
      height: this.height,
      groundY: this.groundY,
      phase: this.phase,
      time: this.elapsedTime,
      score: this.score,
      goalScore: GOAL_SCORE,
      currentLevel: this.currentLevel,
      lives: this.lives,
      streak: this.streak,
      theme: this.currentTheme,
      windForce: this.windForce,
      windStreaks: this.windStreaks,
      stars: this.stars,
      basket: this.basket,
      fallingObjects: this.fallingObjects,
      telegraphs: this.telegraphs,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      clouds: this.clouds,
      motes: this.motes,
      missFlashAlpha: this.missFlashAlpha,
      catchFlashAlpha: this.catchFlashAlpha,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      showHitboxes: this.showHitboxes,
      powerUps: {
        wideRemaining: this.wideRemaining,
        wideDuration: WIDE_BASKET_DURATION,
        slowRemaining: this.slowRemaining,
        slowDuration: SLOW_TIME_DURATION,
      },
      debuffs: {
        stunRemaining: this.stunRemaining,
        stunDuration: THUNDER_STUN_DURATION,
        chillRemaining: this.chillRemaining,
        chillDuration: FROST_CHILL_DURATION,
      },
    });
  }

  private emitHud(): void {
    const activeCfg = getLevelConfig(
      this.phase === 'TITLE' ? this.selectedStartLevel : this.currentLevel
    );

    this.onHudChange({
      phase: this.phase,
      score: this.score,
      lives: this.lives,
      maxLives: MAX_LIVES,
      speedMultiplier: this.getSpeedMultiplier(),
      streak: this.streak,
      bestStreak: this.bestStreak,
      bestScore: this.bestScore,
      goalScore: GOAL_SCORE,
      congratulationsReached: this.congratulationsReached,
      showHitboxes: this.showHitboxes,
      muted: this.sound.isMuted(),
      powerUps: {
        wideRemaining: this.wideRemaining,
        wideDuration: WIDE_BASKET_DURATION,
        slowRemaining: this.slowRemaining,
        slowDuration: SLOW_TIME_DURATION,
      },
      debuffs: {
        stunRemaining: this.stunRemaining,
        stunDuration: THUNDER_STUN_DURATION,
        chillRemaining: this.chillRemaining,
        chillDuration: FROST_CHILL_DURATION,
      },
      currentLevel: this.currentLevel,
      levelName: activeCfg.name,
      levelFeatureSummary: activeCfg.featureSummary,
      levelCatches: this.levelCatches,
      levelTargetCatches: activeCfg.targetCatches,
      campaignCleared: this.campaignVictoryReached,
      highestUnlockedLevel: this.highestUnlockedLevel,
      selectedStartLevel: this.selectedStartLevel,
      isDarkSky: activeCfg.theme.isDarkSky,
      windForce: this.windForce,
      levelBanner: this.levelBanner ? { ...this.levelBanner } : null,
      levelCompleteInfo: this.levelCompleteInfo ? { ...this.levelCompleteInfo } : null,
    });
  }

  private clearHeldInputs(): void {
    this.held.left = false;
    this.held.right = false;
    this.pointerActive = false;
    this.pointerTargetX = null;
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    const code = event.code;

    if (code === 'ArrowLeft' || code === 'KeyA') {
      event.preventDefault();
      this.held.left = true;
      return;
    }
    if (code === 'ArrowRight' || code === 'KeyD') {
      event.preventDefault();
      this.held.right = true;
      return;
    }

    if (event.repeat) return;

    if (code === 'Enter' || code === 'Space') {
      if (this.phase === 'TITLE') {
        event.preventDefault();
        this.startGame();
      } else if (this.phase === 'PLAYING' && code === 'Space') {
        event.preventDefault();
        this.togglePause();
      } else if (this.phase === 'PAUSED') {
        event.preventDefault();
        this.togglePause();
      } else if (this.phase === 'LEVEL_COMPLETE') {
        event.preventDefault();
        this.proceedToNextLevel();
      } else if (this.phase === 'CONGRATULATIONS') {
        event.preventDefault();
        this.continueAfterCongratulations();
      } else if (this.phase === 'CAMPAIGN_VICTORY') {
        event.preventDefault();
        this.continueEndlessMode();
      } else if (this.phase === 'GAME_OVER') {
        event.preventDefault();
        this.restartGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        event.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (
      code === 'KeyR' &&
      (this.phase === 'PLAYING' ||
        this.phase === 'PAUSED' ||
        this.phase === 'GAME_OVER' ||
        this.phase === 'CONGRATULATIONS' ||
        this.phase === 'CAMPAIGN_VICTORY')
    ) {
      event.preventDefault();
      this.restartGame();
      return;
    }

    if (code === 'KeyH') {
      event.preventDefault();
      this.toggleHitboxes();
      return;
    }

    if (code === 'KeyM') {
      event.preventDefault();
      this.toggleMuted();
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      this.held.left = false;
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      this.held.right = false;
    }
  };

  private handleWindowBlur = (): void => {
    this.clearHeldInputs();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldInputs();
      if (this.phase === 'PLAYING') {
        this.phase = 'PAUSED';
        this.emitHud();
      }
    }
  };

  private handlePointerDown = (event: PointerEvent): void => {
    if (this.phase !== 'PLAYING') return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerActive = true;
    this.pointerTargetX = event.clientX - rect.left;
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (!this.pointerActive || this.phase !== 'PLAYING') return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerTargetX = event.clientX - rect.left;
  };

  private handlePointerUp = (): void => {
    this.pointerActive = false;
    this.pointerTargetX = null;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private loadBestScore(): number {
    try {
      const saved = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      const parsed = saved ? parseInt(saved, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(value: number): void {
    try {
      window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(value));
    } catch {
      // Ignore storage restrictions
    }
  }

  private loadUnlockedLevel(): number {
    try {
      const saved = window.localStorage.getItem(UNLOCKED_LEVEL_STORAGE_KEY);
      const parsed = saved ? parseInt(saved, 10) : 1;
      return Number.isFinite(parsed) ? Math.max(1, Math.min(MAX_LEVEL, parsed)) : 1;
    } catch {
      return 1;
    }
  }

  private saveUnlockedLevel(level: number): void {
    try {
      window.localStorage.setItem(UNLOCKED_LEVEL_STORAGE_KEY, String(level));
    } catch {
      // Ignore storage restrictions
    }
  }

  private clearStoredProgress(): void {
    try {
      window.localStorage.removeItem(UNLOCKED_LEVEL_STORAGE_KEY);
      window.localStorage.removeItem(BEST_SCORE_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }
}
