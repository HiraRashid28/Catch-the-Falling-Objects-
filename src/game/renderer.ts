import {
  BasketState,
  Cloud,
  FallingObject,
  FallingObjectKind,
  RenderState,
  SpawnTelegraph,
} from './types';

export function getObjectAccentColor(kind: FallingObjectKind): string {
  switch (kind) {
    case 'apple':
      return '#ef4444';
    case 'star':
      return '#facc15';
    case 'gem':
      return '#a855f7';
    case 'orange':
      return '#fb923c';
    case 'powerup_wide':
      return '#10b981';
    case 'powerup_slow':
      return '#06b6d4';
    case 'powerup_life':
      return '#f43f5e';
    case 'hazard_thunder':
      return '#eab308';
    case 'hazard_thorn':
      return '#dc2626';
    case 'hazard_frost':
      return '#38bdf8';
  }
}

export function renderGameFrame(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { width, height, shakeX, shakeY } = state;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Apply decaying camera shake transform
  if (shakeX !== 0 || shakeY !== 0) {
    ctx.translate(shakeX, shakeY);
  }

  // 1. Layered dynamic orchard sky & landscape (Painter's Algorithm: back to front)
  drawSkyAndCelestial(ctx, state);
  drawClouds(ctx, state.clouds, state.theme.cloudRgb);
  drawHillsAndOrchard(ctx, state);
  drawAmbientMotes(ctx, state);

  // 2. Shifting orchard wind gust streaks (Levels 4–5)
  if (Math.abs(state.windForce) > 10) {
    drawWindStreaks(ctx, state);
  }

  // 3. Top-edge drop telegraphs
  for (let i = 0; i < state.telegraphs.length; i++) {
    drawSpawnTelegraph(ctx, state.telegraphs[i]);
  }

  // 4. Falling geometric objects, power-ups & hazards
  for (let i = 0; i < state.fallingObjects.length; i++) {
    drawFallingObject(ctx, state.fallingObjects[i], state.time);
  }

  // 5. Player basket with shadow, banking tilt, squash-and-stretch, and active buff/debuff auras
  drawBasket(
    ctx,
    state.basket,
    state.groundY,
    state.powerUps.wideRemaining,
    state.debuffs.stunRemaining,
    state.debuffs.chillRemaining,
    state.time
  );

  // 6. Foreground grass blades
  drawForegroundGrass(ctx, state);

  // 7. Pooled particle bursts & celebratory confetti
  drawParticles(ctx, state);

  // 8. Floating score, power-up & warning popups
  drawFloatingTexts(ctx, state);

  // 9. Optional Computer Graphics AABB Hitbox & Coordinate System Inspector
  if (state.showHitboxes) {
    drawComputerGraphicsOverlay(ctx, state);
  }

  ctx.restore();

  // 10. Active Slow Time subtle cool perimeter aura
  if (state.powerUps.slowRemaining > 0) {
    const fadeIn = Math.min(1, state.powerUps.slowRemaining / 1.2);
    const pulse = 0.82 + 0.18 * Math.sin(state.time * 5);
    const slowGrad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.34,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    slowGrad.addColorStop(0, 'rgba(6, 182, 212, 0)');
    slowGrad.addColorStop(1, `rgba(14, 165, 233, ${0.22 * fadeIn * pulse})`);
    ctx.fillStyle = slowGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 11. Screen-edge miss vignette / catch flash (unshaken viewport space)
  if (state.missFlashAlpha > 0.005) {
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.25,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    grad.addColorStop(1, `rgba(220, 38, 38, ${state.missFlashAlpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  if (state.catchFlashAlpha > 0.005) {
    const grad = ctx.createRadialGradient(
      state.basket.x + state.basket.width / 2,
      state.basket.y,
      10,
      state.basket.x + state.basket.width / 2,
      state.basket.y,
      160
    );
    grad.addColorStop(0, `rgba(254, 240, 138, ${state.catchFlashAlpha})`);
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawSkyAndCelestial(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { width, height, time, theme, stars } = state;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, theme.skyTop);
  skyGrad.addColorStop(0.58, theme.skyMid);
  skyGrad.addColorStop(1, theme.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  // Twinkling geometric stars during dusk and Starlight Grove (Levels 4–5)
  if (theme.starOpacity > 0.01) {
    ctx.save();
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * s.twinkleSpeed + s.twinklePhase));
      const sx = s.xRatio * width;
      const sy = s.yRatio * (state.groundY * 0.72);
      ctx.globalAlpha = theme.starOpacity * twinkle;
      ctx.fillStyle = '#fef9c3';

      if (s.radius > 2.1) {
        // 4-point geometric sparkle star
        const arm = s.radius * 2.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy - arm);
        ctx.lineTo(sx + s.radius * 0.5, sy - s.radius * 0.5);
        ctx.lineTo(sx + arm, sy);
        ctx.lineTo(sx + s.radius * 0.5, sy + s.radius * 0.5);
        ctx.lineTo(sx, sy + arm);
        ctx.lineTo(sx - s.radius * 0.5, sy + s.radius * 0.5);
        ctx.lineTo(sx - arm, sy);
        ctx.lineTo(sx - s.radius * 0.5, sy - s.radius * 0.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Sun / Crescent Moon in upper-right quadrant
  const sunX = width * 0.84;
  const sunY = height * theme.sunYRatio;
  const sunR = Math.max(28, Math.min(48, width * 0.04));

  // Soft outer celestial glow
  const glowGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 3.8);
  glowGrad.addColorStop(0, theme.moonBlend > 0.5 ? 'rgba(224, 242, 254, 0.45)' : 'rgba(255, 246, 179, 0.52)');
  glowGrad.addColorStop(0.45, theme.moonBlend > 0.5 ? 'rgba(186, 230, 253, 0.14)' : 'rgba(254, 232, 138, 0.16)');
  glowGrad.addColorStop(1, 'rgba(254, 232, 138, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Rotating sunbeams (fade away cleanly as moon rises)
  if (theme.moonBlend < 0.85) {
    ctx.save();
    ctx.globalAlpha = 1 - theme.moonBlend;
    ctx.translate(sunX, sunY);
    ctx.rotate(time * 0.06);
    ctx.fillStyle = theme.sunRayColor;
    const rayCount = 12;
    for (let i = 0; i < rayCount; i++) {
      const a1 = (i / rayCount) * Math.PI * 2;
      const a2 = a1 + (Math.PI / rayCount) * 0.62;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a1) * sunR * 4.5, Math.sin(a1) * sunR * 4.5);
      ctx.lineTo(Math.cos(a2) * sunR * 4.5, Math.sin(a2) * sunR * 4.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Crisp celestial disc
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fillStyle = theme.sunHalo;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 0.86, 0, Math.PI * 2);
  ctx.fillStyle = theme.sunCore;
  ctx.fill();

  // Carve crescent moon silhouette smoothly for Starlight Grove
  if (theme.moonBlend > 0.15) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (theme.moonBlend - 0.15) / 0.85);
    ctx.beginPath();
    ctx.arc(sunX + sunR * 0.42, sunY - sunR * 0.2, sunR * 0.84, 0, Math.PI * 2);
    ctx.fillStyle = theme.skyTop;
    ctx.fill();
    ctx.restore();
  }
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  clouds: Cloud[],
  cloudRgb: [number, number, number]
): void {
  const [r, g, b] = cloudRgb;
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${c.opacity})`;

    ctx.beginPath();
    ctx.arc(-28, 6, 20, 0, Math.PI * 2);
    ctx.arc(-4, -8, 28, 0, Math.PI * 2);
    ctx.arc(24, -2, 24, 0, Math.PI * 2);
    ctx.arc(46, 8, 17, 0, Math.PI * 2);
    ctx.rect(-28, 6, 74, 19);
    ctx.fill();
    ctx.restore();
  }
}

function drawHillsAndOrchard(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { width, height, groundY, theme } = state;

  // Far misty ridge (quadratic curve)
  ctx.beginPath();
  ctx.moveTo(-20, groundY - 46);
  ctx.quadraticCurveTo(width * 0.22, groundY - 148, width * 0.48, groundY - 68);
  ctx.quadraticCurveTo(width * 0.76, groundY - 154, width + 20, groundY - 56);
  ctx.lineTo(width + 20, height + 20);
  ctx.lineTo(-20, height + 20);
  ctx.closePath();
  ctx.fillStyle = theme.farHill;
  ctx.fill();

  // Mid rolling hills
  ctx.beginPath();
  ctx.moveTo(-20, groundY - 18);
  ctx.quadraticCurveTo(width * 0.18, groundY - 94, width * 0.44, groundY - 26);
  ctx.quadraticCurveTo(width * 0.72, groundY - 98, width + 20, groundY - 22);
  ctx.lineTo(width + 20, height + 20);
  ctx.lineTo(-20, height + 20);
  ctx.closePath();
  const midHillGrad = ctx.createLinearGradient(0, groundY - 98, 0, height);
  midHillGrad.addColorStop(0, theme.midHillTop);
  midHillGrad.addColorStop(1, theme.midHillBottom);
  ctx.fillStyle = midHillGrad;
  ctx.fill();

  // Stylized geometric orchard trees perched along distant hill crest
  const treePositions = [0.09, 0.16, 0.84, 0.92];
  for (let i = 0; i < treePositions.length; i++) {
    const tx = width * treePositions[i];
    const ty = groundY - (i % 2 === 0 ? 48 : 38);
    const ts = i % 2 === 0 ? 1 : 0.82;
    drawOrchardTree(ctx, tx, ty, ts, theme.treeTrunk, theme.treeCanopy, theme.treeHighlight);
  }

  // Main meadow floor strip
  const groundGrad = ctx.createLinearGradient(0, groundY - 10, 0, height + 20);
  groundGrad.addColorStop(0, theme.groundTop);
  groundGrad.addColorStop(0.28, theme.groundMid);
  groundGrad.addColorStop(1, theme.groundBottom);
  ctx.fillStyle = groundGrad;
  ctx.fillRect(-20, groundY - 6, width + 40, height - groundY + 30);

  // Crisp sunlit/moonlit top edge along the meadow
  ctx.fillStyle = theme.groundEdge;
  ctx.fillRect(-20, groundY - 6, width + 40, 5);
}

function drawOrchardTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  trunkColor: string,
  canopyColor: string,
  highlightColor: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = trunkColor;
  ctx.fillRect(-4, 0, 8, 22);

  ctx.fillStyle = canopyColor;
  ctx.beginPath();
  ctx.arc(0, -10, 18, 0, Math.PI * 2);
  ctx.arc(-12, -4, 13, 0, Math.PI * 2);
  ctx.arc(12, -4, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = highlightColor;
  ctx.beginPath();
  ctx.arc(-4, -14, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAmbientMotes(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { motes, time, theme } = state;
  const [r, g, b] = theme.moteRgb;
  const glowBoost = theme.isDarkSky ? 1.45 : 1;

  ctx.save();
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + m.driftPhase);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.95, m.alpha * glowBoost * (0.45 + 0.55 * pulse))})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius * (theme.isDarkSky ? 1.25 : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWindStreaks(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { windStreaks, windForce, theme } = state;
  const intensity = Math.min(1, Math.abs(windForce) / 140);
  const dir = Math.sign(windForce) || 1;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = theme.isDarkSky
    ? `rgba(224, 242, 254, ${0.26 * intensity})`
    : `rgba(255, 250, 235, ${0.32 * intensity})`;
  ctx.lineWidth = 2;

  for (let i = 0; i < windStreaks.length; i++) {
    const w = windStreaks[i];
    const len = w.length * (0.55 + 0.45 * intensity);
    ctx.globalAlpha = w.alpha * intensity;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.quadraticCurveTo(w.x + dir * len * 0.5, w.y - 5, w.x + dir * len, w.y + 1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpawnTelegraph(ctx: CanvasRenderingContext2D, tele: SpawnTelegraph): void {
  const progress = Math.min(1, tele.timer / tele.duration);
  const alpha = Math.sin(progress * Math.PI) * 0.94;
  const color = getObjectAccentColor(tele.kind);
  const isPowerUp =
    tele.kind === 'powerup_wide' ||
    tele.kind === 'powerup_slow' ||
    tele.kind === 'powerup_life';
  const isThunder = tele.kind === 'hazard_thunder';
  const isThorn = tele.kind === 'hazard_thorn';
  const isFrost = tele.kind === 'hazard_frost';
  const cx = tele.x + tele.size / 2;
  const cy = 66 + progress * 10;

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);

  if (isThunder || isThorn || isFrost) {
    const ringColor = isThunder ? '#facc15' : isFrost ? '#38bdf8' : '#ef4444';
    const fillColor = isThunder ? '#334155' : isFrost ? '#0c4a6e' : '#b91c1c';

    ctx.beginPath();
    ctx.arc(cx, cy, 13 + progress * 4, 0, Math.PI * 2);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isThunder ? '#fef08a' : isFrost ? '#e0f2fe' : '#fef2f2';
    ctx.stroke();

    if (isThunder) {
      // Miniature lightning bolt glyph inside telegraph
      ctx.beginPath();
      ctx.moveTo(cx + 1.5, cy - 6);
      ctx.lineTo(cx - 3.5, cy + 0.5);
      ctx.lineTo(cx + 0.5, cy + 0.5);
      ctx.lineTo(cx - 1.5, cy + 6.5);
      ctx.lineTo(cx + 3.5, cy - 0.5);
      ctx.lineTo(cx - 0.5, cy - 0.5);
      ctx.closePath();
      ctx.fillStyle = '#fde047';
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isFrost ? '*' : '!', cx, cy + (isFrost ? 2 : 0.5));
    }

    ctx.restore();
    return;
  }

  if (isPowerUp) {
    // Glowing beacon ring for rare power-ups & extra-life hearts
    ctx.beginPath();
    ctx.arc(cx, cy, 12 + progress * 8, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = tele.kind === 'powerup_life' ? '#ffe4e6' : '#fef08a';
    ctx.fill();
  }

  // Subtle downward chevron indicator at top sky edge
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 5);
  ctx.lineTo(cx, cy + 4);
  ctx.lineTo(cx + 8, cy - 5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

function drawFallingObject(ctx: CanvasRenderingContext2D, obj: FallingObject, time: number): void {
  const cx = obj.x + obj.size / 2;
  const cy = obj.y + obj.size / 2;
  const r = obj.size / 2;

  ctx.save();
  ctx.translate(cx, cy);

  // Level 3+ Hazard: Thunder Cloud (stuns the basket on contact)
  if (obj.kind === 'hazard_thunder') {
    const crackle = 0.65 + 0.35 * Math.sin(time * 22 + obj.wobblePhase);

    // Electric amber-indigo warning halo
    const thunderGlow = ctx.createRadialGradient(0, 2, r * 0.35, 0, 2, r * 1.55);
    thunderGlow.addColorStop(0, `rgba(250, 204, 21, ${0.42 * crackle})`);
    thunderGlow.addColorStop(0.55, 'rgba(71, 85, 105, 0.25)');
    thunderGlow.addColorStop(1, 'rgba(71, 85, 105, 0)');
    ctx.fillStyle = thunderGlow;
    ctx.beginPath();
    ctx.arc(0, 2, r * 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Jagged golden lightning bolt flickering beneath the storm cloud
    ctx.save();
    ctx.translate(0, r * 0.28);
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(-7, 5);
    ctx.lineTo(0, 5);
    ctx.lineTo(-4, 15);
    ctx.lineTo(8, 3);
    ctx.lineTo(1, 3);
    ctx.closePath();
    ctx.fillStyle = crackle > 0.8 ? '#fef08a' : '#facc15';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#854d0e';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Dark stormy geometric cloud body
    const cloudGrad = ctx.createLinearGradient(0, -r, 0, r * 0.4);
    cloudGrad.addColorStop(0, '#64748b');
    cloudGrad.addColorStop(0.55, '#334155');
    cloudGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = cloudGrad;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(-r * 0.52, -1, r * 0.48, Math.PI * 0.5, Math.PI * 1.65);
    ctx.arc(-r * 0.08, -r * 0.34, r * 0.54, Math.PI * 1.05, Math.PI * 1.92);
    ctx.arc(r * 0.5, -1, r * 0.46, Math.PI * 1.35, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle electric eye / warning glint inside cloud
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-r * 0.22, -2, 2.2, 0, Math.PI * 2);
    ctx.arc(r * 0.22, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  // Level 4+ Hazard: Spiky Storm Orb (-1 life on contact)
  if (obj.kind === 'hazard_thorn') {
    const dangerPulse = 0.7 + 0.3 * Math.sin(time * 14 + obj.wobblePhase);

    const dangerGlow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.45);
    dangerGlow.addColorStop(0, `rgba(239, 68, 68, ${0.42 * dangerPulse})`);
    dangerGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = dangerGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(obj.rotation);

    const spikes = 8;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const dist = i % 2 === 0 ? r + 3.5 : r * 0.66;
      const angle = (i * Math.PI) / spikes;
      const sx = Math.cos(angle) * dist;
      const sy = Math.sin(angle) * dist;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();

    const hullGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, r + 3);
    hullGrad.addColorStop(0, '#475569');
    hullGrad.addColorStop(0.6, '#1e293b');
    hullGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = hullGrad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#fca5a5';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34 * (0.9 + 0.14 * dangerPulse), 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-2, -2, r * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = '#fee2e2';
    ctx.fill();

    ctx.restore();
    return;
  }

  // Level 5 Hazard: Frost Meteor (chills & slows basket on contact)
  if (obj.kind === 'hazard_frost') {
    const shimmer = 0.72 + 0.28 * Math.sin(time * 12 + obj.wobblePhase);

    const frostGlow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.55);
    frostGlow.addColorStop(0, `rgba(56, 189, 248, ${0.46 * shimmer})`);
    frostGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = frostGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(obj.rotation);

    // 6-point jagged crystal frost star
    const pts = 6;
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const dist = i % 2 === 0 ? r + 3 : r * 0.44;
      const angle = (i * Math.PI) / pts;
      const sx = Math.cos(angle) * dist;
      const sy = Math.sin(angle) * dist;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();

    const iceGrad = ctx.createLinearGradient(-r, -r, r, r);
    iceGrad.addColorStop(0, '#e0f2fe');
    iceGrad.addColorStop(0.5, '#38bdf8');
    iceGrad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = iceGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Dark ice core
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = '#0c4a6e';
    ctx.fill();

    ctx.restore();
    return;
  }

  // Rare Power-Ups & Extra-Life Heart Pickup
  if (obj.kind === 'powerup_wide' || obj.kind === 'powerup_slow' || obj.kind === 'powerup_life') {
    const pulse = 1 + Math.sin(time * 7.5 + obj.wobblePhase) * 0.08;
    const isWide = obj.kind === 'powerup_wide';
    const isLife = obj.kind === 'powerup_life';
    const glowColor = isLife
      ? 'rgba(244, 63, 94, 0.42)'
      : isWide
        ? 'rgba(16, 185, 129, 0.36)'
        : 'rgba(6, 182, 212, 0.38)';

    const aura = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.65 * pulse);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    aura.addColorStop(0.45, glowColor);
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65 * pulse, 0, Math.PI * 2);
    ctx.fill();

    for (let s = 0; s < 3; s++) {
      const angle = time * 3.6 + (s * Math.PI * 2) / 3;
      const sx = Math.cos(angle) * (r + 5);
      const sy = Math.sin(angle) * (r + 5);
      ctx.fillStyle = isLife ? '#fda4af' : '#fef08a';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(pulse, pulse);

    if (isLife) {
      // Glowing circular crest behind geometric 2D heart
      const badgeGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 2, 0, 0, r + 1);
      badgeGrad.addColorStop(0, '#fff1f2');
      badgeGrad.addColorStop(0.55, '#ffe4e6');
      badgeGrad.addColorStop(1, '#fda4af');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = badgeGrad;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#f43f5e';
      ctx.stroke();

      // Crisp geometric 2D Heart shape (cubic Bezier lobes)
      const hs = r * 0.62;
      ctx.beginPath();
      ctx.moveTo(0, hs * 0.88);
      ctx.bezierCurveTo(-hs * 1.35, hs * 0.12, -hs * 1.15, -hs * 0.98, 0, -hs * 0.34);
      ctx.bezierCurveTo(hs * 1.15, -hs * 0.98, hs * 1.35, hs * 0.12, 0, hs * 0.88);
      ctx.closePath();

      const heartGrad = ctx.createLinearGradient(0, -hs, 0, hs);
      heartGrad.addColorStop(0, '#fb7185');
      heartGrad.addColorStop(0.45, '#e11d48');
      heartGrad.addColorStop(1, '#9f1239');
      ctx.fillStyle = heartGrad;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#881337';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Subtle white '+' recovery emblem inside heart
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -hs * 0.08);
      ctx.lineTo(0, hs * 0.38);
      ctx.moveTo(-hs * 0.23, hs * 0.15);
      ctx.lineTo(hs * 0.23, hs * 0.15);
      ctx.stroke();
    } else if (isWide) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3 - Math.PI / 6;
        const hx = Math.cos(angle) * (r + 1);
        const hy = Math.sin(angle) * (r + 1);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();

      const hexGrad = ctx.createLinearGradient(-r, -r, r, r);
      hexGrad.addColorStop(0, '#34d399');
      hexGrad.addColorStop(0.55, '#10b981');
      hexGrad.addColorStop(1, '#047857');
      ctx.fillStyle = hexGrad;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fef08a';
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#064e3b';
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, 0);
      ctx.lineTo(r * 0.48, 0);
      ctx.moveTo(-r * 0.24, -r * 0.25);
      ctx.lineTo(-r * 0.5, 0);
      ctx.lineTo(-r * 0.24, r * 0.25);
      ctx.moveTo(r * 0.24, -r * 0.25);
      ctx.lineTo(r * 0.5, 0);
      ctx.lineTo(r * 0.24, r * 0.25);
      ctx.stroke();
    } else {
      const orbGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 2, 0, 0, r + 1);
      orbGrad.addColorStop(0, '#bae6fd');
      orbGrad.addColorStop(0.5, '#06b6d4');
      orbGrad.addColorStop(1, '#0369a1');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = orbGrad;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#e0f2fe';
      ctx.stroke();

      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#0c4a6e';
      ctx.stroke();

      const hw = r * 0.36;
      const hh = r * 0.44;
      ctx.beginPath();
      ctx.moveTo(-hw, -hh);
      ctx.lineTo(hw, -hh);
      ctx.lineTo(0, 0);
      ctx.lineTo(hw, hh);
      ctx.lineTo(-hw, hh);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-hw - 2, -hh);
      ctx.lineTo(hw + 2, -hh);
      ctx.moveTo(-hw - 2, hh);
      ctx.lineTo(hw + 2, hh);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  // Soft drop shadow glow behind regular object for crisp figure-ground separation
  ctx.beginPath();
  ctx.arc(0, 3, r + 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 30, 48, 0.2)';
  ctx.fill();

  if (obj.kind === 'apple') {
    ctx.rotate(Math.sin(obj.rotation) * 0.2);

    const appleGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.25, r * 0.15, 0, 2, r);
    appleGrad.addColorStop(0, '#ff6b6b');
    appleGrad.addColorStop(0.55, '#ef4444');
    appleGrad.addColorStop(1, '#b91c1c');
    ctx.beginPath();
    ctx.arc(0, 2, r - 2, 0, Math.PI * 2);
    ctx.fillStyle = appleGrad;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#7f1d1d';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.14, r * 0.18, r * 0.3, -0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -r + 5);
    ctx.quadraticCurveTo(2, -r - 3, 5, -r - 4);
    ctx.strokeStyle = '#6c3e1b';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(7, -r + 3, 7, 3.6, -0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#22c55e';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#14532d';
    ctx.stroke();
  } else if (obj.kind === 'star') {
    ctx.rotate(obj.rotation);

    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const dist = i % 2 === 0 ? r + 1 : r * 0.48;
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const sx = Math.cos(angle) * dist;
      const sy = Math.sin(angle) * dist;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    const starGrad = ctx.createRadialGradient(-3, -4, 2, 0, 0, r + 2);
    starGrad.addColorStop(0, '#fef08a');
    starGrad.addColorStop(0.6, '#facc15');
    starGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = starGrad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#92400e';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const sx = Math.cos(angle) * (r * 0.42);
      const sy = Math.sin(angle) * (r * 0.42);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();
  } else if (obj.kind === 'gem') {
    ctx.rotate(obj.rotation);

    ctx.beginPath();
    ctx.moveTo(0, -r - 1);
    ctx.lineTo(r - 1, -2);
    ctx.lineTo(0, r + 1);
    ctx.lineTo(-(r - 1), -2);
    ctx.closePath();
    const gemGrad = ctx.createLinearGradient(-r, -r, r, r);
    gemGrad.addColorStop(0, '#e879f9');
    gemGrad.addColorStop(0.5, '#9333ea');
    gemGrad.addColorStop(1, '#581c87');
    ctx.fillStyle = gemGrad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#3b0764';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -r + 2);
    ctx.lineTo(r * 0.45, -2);
    ctx.lineTo(-r * 0.45, -2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -2);
    ctx.lineTo(r * 0.45, -2);
    ctx.lineTo(0, r - 3);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fill();
  } else {
    ctx.rotate(Math.sin(obj.rotation) * 0.18);

    const orangeGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    orangeGrad.addColorStop(0, '#fed7aa');
    orangeGrad.addColorStop(0.45, '#fb923c');
    orangeGrad.addColorStop(1, '#ea580c');
    ctx.beginPath();
    ctx.arc(0, 1, r - 2, 0, Math.PI * 2);
    ctx.fillStyle = orangeGrad;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#9a3412';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 1, r - 6.5, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -r + 4.5, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#16a34a';
    ctx.fill();
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  ctx.restore();
}

function drawBasket(
  ctx: CanvasRenderingContext2D,
  basket: BasketState,
  groundY: number,
  wideRemaining: number,
  stunRemaining: number,
  chillRemaining: number,
  time: number
): void {
  const { x, y, width, height, tilt, scaleX, scaleY, catchGlow } = basket;
  const isStunned = stunRemaining > 0;
  const isChilled = chillRemaining > 0;
  const stunJitterX = isStunned ? Math.sin(time * 68) * 3.8 : 0;
  const cx = x + width / 2 + stunJitterX;
  const pivotY = y + height;
  const isWideActive = wideRemaining > 0;
  const isWideExpiring = isWideActive && wideRemaining <= 1.6;
  const wideAuraAlpha = isWideActive
    ? isWideExpiring
      ? 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 20))
      : 0.72
    : 0;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(
    cx,
    groundY + 5,
    width * 0.52 * scaleX,
    7.5,
    0,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = isWideActive ? 'rgba(6, 95, 70, 0.38)' : 'rgba(18, 48, 22, 0.36)';
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, pivotY);
  ctx.rotate(tilt);
  ctx.scale(scaleX, scaleY);

  const left = -width / 2;
  const top = -height;
  const insetBottom = 16;

  if (wideAuraAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = wideAuraAlpha;
    ctx.beginPath();
    ctx.roundRect(left - 10, top - 5, width + 20, height + 10, 12);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  // Icy frost rim halo when chilled by Level 5 Frost Meteor
  if (isChilled) {
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.roundRect(left - 8, top - 4, width + 16, height + 8, 10);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  }

  // Crackling electric arcs when stunned by Level 3+ Thunder Cloud
  if (isStunned) {
    ctx.save();
    ctx.strokeStyle = Math.sin(time * 40) > 0 ? '#fef08a' : '#facc15';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const zigCount = 6;
    for (let i = 0; i <= zigCount; i++) {
      const px = left - 6 + ((width + 12) * i) / zigCount;
      const py = top - 5 + (i % 2 === 0 ? -5 : 4) * Math.sin(time * 32 + i * 2.1);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(left - 8, top + height * 0.45);
    ctx.lineTo(left - 14, top + height * 0.2);
    ctx.lineTo(left - 4, top + height * 0.1);
    ctx.moveTo(left + width + 8, top + height * 0.45);
    ctx.lineTo(left + width + 14, top + height * 0.2);
    ctx.lineTo(left + width + 4, top + height * 0.1);
    ctx.stroke();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.ellipse(0, top + 6, width / 2 - 2, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#5c2d0c';
  ctx.fill();

  if (catchGlow > 0.01) {
    ctx.beginPath();
    ctx.ellipse(0, top + 6, width / 2 - 6, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(254, 240, 138, ${catchGlow * 0.75})`;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(left + 3, top + 8);
  ctx.lineTo(left + width - 3, top + 8);
  ctx.lineTo(left + width - insetBottom, 0);
  ctx.lineTo(left + insetBottom, 0);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(left, top + 8, left + width, 0);
  bodyGrad.addColorStop(0, '#e59227');
  bodyGrad.addColorStop(0.5, '#d47616');
  bodyGrad.addColorStop(1, '#a9530c');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  ctx.strokeStyle = 'rgba(104, 46, 10, 0.58)';
  ctx.lineWidth = 2.2;
  const rows = 3;
  for (let r = 1; r <= rows; r++) {
    const ry = top + 8 + ((height - 8) / (rows + 1)) * r;
    ctx.beginPath();
    ctx.moveTo(left, ry);
    ctx.lineTo(left + width, ry);
    ctx.stroke();
  }

  const cols = Math.max(6, Math.round(width / 20));
  for (let c = 1; c < cols; c++) {
    const t = c / cols;
    const topX = left + width * t;
    const botX = left + insetBottom + (width - insetBottom * 2) * t;
    ctx.beginPath();
    ctx.moveTo(topX, top + 8);
    ctx.lineTo(botX, 0);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255, 245, 200, 0.18)';
  ctx.fillRect(left + 6, top + 8, width * 0.28, height);
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(left + 3, top + 8);
  ctx.lineTo(left + width - 3, top + 8);
  ctx.lineTo(left + width - insetBottom, 0);
  ctx.lineTo(left + insetBottom, 0);
  ctx.closePath();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = '#5c2d0c';
  ctx.lineJoin = 'round';
  ctx.stroke();

  const rimW = width + 12;
  const rimH = 13;
  const rimX = -rimW / 2;
  const rimY = top;
  const rimGrad = ctx.createLinearGradient(0, rimY, 0, rimY + rimH);
  rimGrad.addColorStop(0, '#fbbf24');
  rimGrad.addColorStop(0.55, '#f59e0b');
  rimGrad.addColorStop(1, '#c2690a');

  ctx.beginPath();
  ctx.roundRect(rimX, rimY, rimW, rimH, 6.5);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#5c2d0c';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(rimX + 10, rimY + 3.5);
  ctx.lineTo(rimX + rimW - 10, rimY + 3.5);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawForegroundGrass(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { width, groundY, time, theme, windForce } = state;
  const tuftSpacing = 54;
  const windLean = (windForce / 140) * 6.5;

  ctx.save();
  ctx.strokeStyle = theme.grassBlade;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';

  for (let gx = 18; gx < width; gx += tuftSpacing) {
    const sway = Math.sin(time * 2.1 + gx * 0.04) * 3.5 + windLean;
    const baseY = groundY + 14 + ((gx * 7) % 10);
    ctx.beginPath();
    ctx.moveTo(gx, baseY);
    ctx.quadraticCurveTo(gx - 3 + sway * 0.5, baseY - 8, gx - 5 + sway, baseY - 13);
    ctx.moveTo(gx + 3, baseY);
    ctx.quadraticCurveTo(gx + 5 + sway * 0.5, baseY - 9, gx + 8 + sway, baseY - 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { particles } = state;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.active) continue;

    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;

    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.75, 0);
      ctx.lineTo(0, p.size);
      ctx.lineTo(-p.size * 0.75, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
    }
    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { floatingTexts } = state;
  for (let i = 0; i < floatingTexts.length; i++) {
    const item = floatingTexts[i];
    const progress = item.life / item.maxLife;
    const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(item.x, item.y);
    ctx.scale(item.scale, item.scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '700 22px "Fredoka", sans-serif';
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3b1e0a';
    ctx.strokeText(item.text, 0, 0);
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, 0, 0);

    if (item.subtext) {
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeText(item.subtext, 0, 20);
      ctx.fillStyle = '#fffbeb';
      ctx.fillText(item.subtext, 0, 20);
    }

    ctx.restore();
  }
}

function drawComputerGraphicsOverlay(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { basket, fallingObjects, theme, currentLevel, windForce } = state;

  ctx.save();
  ctx.font = '600 11px "JetBrains Mono", monospace';

  // Canvas (0, 0) Coordinate Axes in top-left corner below HUD
  const ax = 20;
  const ay = 94;
  const axisColor = theme.isDarkSky ? '#e2e8f0' : '#1e293b';
  ctx.strokeStyle = axisColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax + 54, ay);
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax, ay + 44);
  ctx.stroke();

  ctx.fillStyle = axisColor;
  ctx.fillText(`(0,0) +X ->  LV:${currentLevel} WIND:${Math.round(windForce)}`, ax + 4, ay - 6);
  ctx.fillText('+Y', ax + 6, ay + 40);

  // Basket AABB hitbox
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 3]);
  ctx.strokeRect(basket.x, basket.y, basket.width, basket.height);
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(20, 83, 45, 0.88)';
  ctx.fillRect(basket.x, basket.y + basket.height + 4, 174, 18);
  ctx.fillStyle = '#dcfce7';
  ctx.fillText(
    `BASKET (${Math.round(basket.x)},${Math.round(basket.y)}) W:${Math.round(basket.width)}`,
    basket.x + 5,
    basket.y + basket.height + 16
  );

  // Falling object AABB hitboxes & velocity vectors
  for (let i = 0; i < fallingObjects.length; i++) {
    const obj = fallingObjects[i];
    const isPowerUp =
      obj.kind === 'powerup_wide' ||
      obj.kind === 'powerup_slow' ||
      obj.kind === 'powerup_life';
    const isHazard =
      obj.kind === 'hazard_thunder' || obj.kind === 'hazard_thorn' || obj.kind === 'hazard_frost';
    ctx.strokeStyle = isHazard
      ? '#f97316'
      : obj.kind === 'powerup_life'
        ? '#f43f5e'
        : isPowerUp
          ? '#0284c7'
          : '#ef4444';
    ctx.lineWidth = isHazard || isPowerUp ? 2.4 : 1.8;
    ctx.strokeRect(obj.x, obj.y, obj.size, obj.size);

    const cx = obj.x + obj.size / 2;
    const cy = obj.y + obj.size / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + obj.vx * 0.14, cy + obj.vy * 0.14);
    ctx.strokeStyle = isHazard ? '#fb923c' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    const label =
      obj.kind === 'hazard_thunder'
        ? 'HZD:THUNDER'
        : obj.kind === 'hazard_thorn'
          ? 'HZD:SPIKE'
          : obj.kind === 'hazard_frost'
            ? 'HZD:FROST'
            : obj.kind === 'powerup_life'
              ? 'PWR:LIFE'
              : isPowerUp
                ? obj.kind === 'powerup_wide'
                  ? 'PWR:WIDE'
                  : 'PWR:SLOW'
                : `(${Math.round(obj.x)},${Math.round(obj.y)})`;
    ctx.fillStyle = isHazard
      ? 'rgba(185, 28, 28, 0.92)'
      : isPowerUp
        ? 'rgba(3, 105, 161, 0.9)'
        : 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(obj.x, obj.y - 17, 94, 15);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(label, obj.x + 4, obj.y - 6);
  }

  ctx.restore();
}
