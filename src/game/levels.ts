import type { HazardKind } from './types';

export interface LevelTheme {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunCore: string;
  sunHalo: string;
  sunRayColor: string;
  sunYRatio: number; // Vertical position of sun/moon (0.16 high noon -> 0.56 sunset)
  moonBlend: number; // 0 = sun, 1 = crescent moon
  starOpacity: number; // 0 = daytime, 1 = full starfield
  cloudRgb: [number, number, number];
  farHill: string;
  midHillTop: string;
  midHillBottom: string;
  treeTrunk: string;
  treeCanopy: string;
  treeHighlight: string;
  groundTop: string;
  groundMid: string;
  groundBottom: string;
  groundEdge: string;
  grassBlade: string;
  moteRgb: [number, number, number];
  isDarkSky: boolean;
}

export interface LevelConfig {
  level: number;
  name: string;
  featureSummary: string;
  bannerHint: string;
  targetCatches: number;
  baseVy: number;
  spawnInterval: number;
  allowPowerUps: boolean;
  allowSway: boolean;
  hazardChance: number;
  allowedHazards: HazardKind[];
  windMaxForce: number;
  doubleDropChance: number;
  theme: LevelTheme;
}

export const MAX_LEVEL = 5;

export const LEVELS: LevelConfig[] = [
  {
    level: 1,
    name: 'Morning Meadow',
    featureSummary: 'Classic catching · Clear 20 catches to unlock Level 2',
    bannerHint: 'Catch 20 falling fruits, stars & gems to clear Level 1!',
    targetCatches: 20,
    baseVy: 195,
    spawnInterval: 1.18,
    allowPowerUps: false,
    allowSway: false,
    hazardChance: 0,
    allowedHazards: [],
    windMaxForce: 0,
    doubleDropChance: 0,
    theme: {
      skyTop: '#2b8fd9',
      skyMid: '#7fd0f8',
      skyHorizon: '#eef8d4',
      sunCore: '#fde047',
      sunHalo: '#fff3b0',
      sunRayColor: 'rgba(255, 250, 205, 0.16)',
      sunYRatio: 0.21,
      moonBlend: 0,
      starOpacity: 0,
      cloudRgb: [255, 253, 245],
      farHill: '#7ec88a',
      midHillTop: '#59b968',
      midHillBottom: '#37914c',
      treeTrunk: '#6c482b',
      treeCanopy: '#388e47',
      treeHighlight: '#5ab562',
      groundTop: '#44a84f',
      groundMid: '#2f8a3e',
      groundBottom: '#1f642c',
      groundEdge: '#7bd36d',
      grassBlade: '#65c45e',
      moteRgb: [255, 250, 210],
      isDarkSky: false,
    },
  },
  {
    level: 2,
    name: 'High Noon Orchard',
    featureSummary: '25 catches · Rare power-ups & swaying stars unlocked',
    bannerHint: 'Goal: 25 catches · Rare Power-Ups unlocked!',
    targetCatches: 25,
    baseVy: 245,
    spawnInterval: 0.98,
    allowPowerUps: true,
    allowSway: true,
    hazardChance: 0,
    allowedHazards: [],
    windMaxForce: 0,
    doubleDropChance: 0,
    theme: {
      skyTop: '#1675d1',
      skyMid: '#5ec2f7',
      skyHorizon: '#dff7d2',
      sunCore: '#fef08a',
      sunHalo: '#ffffff',
      sunRayColor: 'rgba(255, 255, 230, 0.2)',
      sunYRatio: 0.16,
      moonBlend: 0,
      starOpacity: 0,
      cloudRgb: [255, 255, 255],
      farHill: '#65be85',
      midHillTop: '#42ae5e',
      midHillBottom: '#267f43',
      treeTrunk: '#613f24',
      treeCanopy: '#2a7f43',
      treeHighlight: '#4ab061',
      groundTop: '#389e4b',
      groundMid: '#257d39',
      groundBottom: '#185a27',
      groundEdge: '#6fd068',
      grassBlade: '#5bc25b',
      moteRgb: [255, 254, 224],
      isDarkSky: false,
    },
  },
  {
    level: 3,
    name: 'Golden Harvest',
    featureSummary: '30 catches · Avoid Thunder Clouds that stun your basket',
    bannerHint: 'Goal: 30 catches · Avoid Thunder Clouds!',
    targetCatches: 30,
    baseVy: 295,
    spawnInterval: 0.88,
    allowPowerUps: true,
    allowSway: true,
    hazardChance: 0.19,
    allowedHazards: ['hazard_thunder'],
    windMaxForce: 0,
    doubleDropChance: 0,
    theme: {
      skyTop: '#c4632b',
      skyMid: '#f2a452',
      skyHorizon: '#fde7a2',
      sunCore: '#fbbf24',
      sunHalo: '#fef08a',
      sunRayColor: 'rgba(255, 236, 170, 0.18)',
      sunYRatio: 0.34,
      moonBlend: 0,
      starOpacity: 0.08,
      cloudRgb: [255, 238, 210],
      farHill: '#9ab059',
      midHillTop: '#769e3d',
      midHillBottom: '#4e7328',
      treeTrunk: '#59341c',
      treeCanopy: '#5b7d29',
      treeHighlight: '#8fb040',
      groundTop: '#638f34',
      groundMid: '#486e23',
      groundBottom: '#314f17',
      groundEdge: '#9fc44b',
      grassBlade: '#8cb842',
      moteRgb: [255, 228, 150],
      isDarkSky: false,
    },
  },
  {
    level: 4,
    name: 'Sunset Ridge',
    featureSummary: '35 catches · Wind gusts, Spiky Orbs (-1 life) & Thunder Clouds',
    bannerHint: 'Goal: 35 catches · Watch for Wind Gusts & Spiky Orbs!',
    targetCatches: 35,
    baseVy: 345,
    spawnInterval: 0.78,
    allowPowerUps: true,
    allowSway: true,
    hazardChance: 0.22,
    allowedHazards: ['hazard_thorn', 'hazard_thorn', 'hazard_thunder'],
    windMaxForce: 135,
    doubleDropChance: 0,
    theme: {
      skyTop: '#3e235c',
      skyMid: '#b84a62',
      skyHorizon: '#fb923c',
      sunCore: '#fdba74',
      sunHalo: '#f97316',
      sunRayColor: 'rgba(253, 186, 116, 0.14)',
      sunYRatio: 0.5,
      moonBlend: 0.1,
      starOpacity: 0.42,
      cloudRgb: [251, 196, 178],
      farHill: '#574263',
      midHillTop: '#3b5249',
      midHillBottom: '#233b33',
      treeTrunk: '#2e1d26',
      treeCanopy: '#284038',
      treeHighlight: '#47695a',
      groundTop: '#315c43',
      groundMid: '#214531',
      groundBottom: '#152e20',
      groundEdge: '#5b8a63',
      grassBlade: '#4f825b',
      moteRgb: [254, 215, 170],
      isDarkSky: true,
    },
  },
  {
    level: 5,
    name: 'Starlight Grove',
    featureSummary: '40 catches · Double-drop waves, Frost Meteors & all hazards',
    bannerHint: 'Final Stage (40 catches) · Frost Meteors & Double Waves!',
    targetCatches: 40,
    baseVy: 395,
    spawnInterval: 0.7,
    allowPowerUps: true,
    allowSway: true,
    hazardChance: 0.25,
    allowedHazards: ['hazard_frost', 'hazard_frost', 'hazard_thorn', 'hazard_thunder'],
    windMaxForce: 165,
    doubleDropChance: 0.26,
    theme: {
      skyTop: '#0d1736',
      skyMid: '#1d3263',
      skyHorizon: '#35568f',
      sunCore: '#fef9c3',
      sunHalo: '#e0f2fe',
      sunRayColor: 'rgba(186, 230, 253, 0.09)',
      sunYRatio: 0.22,
      moonBlend: 1,
      starOpacity: 1,
      cloudRgb: [148, 179, 222],
      farHill: '#243c5e',
      midHillTop: '#1e4a47',
      midHillBottom: '#133336',
      treeTrunk: '#182230',
      treeCanopy: '#17383b',
      treeHighlight: '#2b5d5e',
      groundTop: '#1f5443',
      groundMid: '#153d32',
      groundBottom: '#0d2922',
      groundEdge: '#3e856d',
      grassBlade: '#347d63',
      moteRgb: [254, 240, 138],
      isDarkSky: true,
    },
  },
];

export function getLevelConfig(level: number): LevelConfig {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return LEVELS[clamped - 1];
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerpNum((a >> 16) & 255, (b >> 16) & 255, c));
  const g = Math.round(lerpNum((a >> 8) & 255, (b >> 8) & 255, c));
  const bl = Math.round(lerpNum(a & 255, b & 255, c));
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

function lerpRgbTuple(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(lerpNum(a[0], b[0], t)),
    Math.round(lerpNum(a[1], b[1], t)),
    Math.round(lerpNum(a[2], b[2], t)),
  ];
}

export function interpolateTheme(from: LevelTheme, to: LevelTheme, t: number): LevelTheme {
  const c = Math.max(0, Math.min(1, t));
  if (c <= 0.001) return from;
  if (c >= 0.999) return to;

  return {
    skyTop: lerpHex(from.skyTop, to.skyTop, c),
    skyMid: lerpHex(from.skyMid, to.skyMid, c),
    skyHorizon: lerpHex(from.skyHorizon, to.skyHorizon, c),
    sunCore: lerpHex(from.sunCore, to.sunCore, c),
    sunHalo: lerpHex(from.sunHalo, to.sunHalo, c),
    sunRayColor: c < 0.5 ? from.sunRayColor : to.sunRayColor,
    sunYRatio: lerpNum(from.sunYRatio, to.sunYRatio, c),
    moonBlend: lerpNum(from.moonBlend, to.moonBlend, c),
    starOpacity: lerpNum(from.starOpacity, to.starOpacity, c),
    cloudRgb: lerpRgbTuple(from.cloudRgb, to.cloudRgb, c),
    farHill: lerpHex(from.farHill, to.farHill, c),
    midHillTop: lerpHex(from.midHillTop, to.midHillTop, c),
    midHillBottom: lerpHex(from.midHillBottom, to.midHillBottom, c),
    treeTrunk: lerpHex(from.treeTrunk, to.treeTrunk, c),
    treeCanopy: lerpHex(from.treeCanopy, to.treeCanopy, c),
    treeHighlight: lerpHex(from.treeHighlight, to.treeHighlight, c),
    groundTop: lerpHex(from.groundTop, to.groundTop, c),
    groundMid: lerpHex(from.groundMid, to.groundMid, c),
    groundBottom: lerpHex(from.groundBottom, to.groundBottom, c),
    groundEdge: lerpHex(from.groundEdge, to.groundEdge, c),
    grassBlade: lerpHex(from.grassBlade, to.grassBlade, c),
    moteRgb: lerpRgbTuple(from.moteRgb, to.moteRgb, c),
    isDarkSky: c < 0.5 ? from.isDarkSky : to.isDarkSky,
  };
}
