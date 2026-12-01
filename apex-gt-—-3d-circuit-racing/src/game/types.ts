import type * as THREE from 'three';

export type TrackId = 'solstice_circuit' | 'kitzbuhel_ridge' | 'harbor_gp';

export type CameraMode = 'chase' | 'hood' | 'far';

export type GamePhase = 'title' | 'countdown' | 'racing' | 'paused' | 'finished';

export interface CarSpec {
  id: string;
  name: string;
  drivetrain: 'RWD' | 'AWD';
  tagline: string;
  topSpeedKmh: number;
  engineForce: number;
  brakeForce: number;
  mass: number;
  cornerGrip: number;
  driftSlipFactor: number;
  paintHex: number;
  accentHex: number;
  cssColor: string;
  statSpeed: number;
  statHandling: number;
  statAccel: number;
}

export interface TrackEnvironmentTheme {
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  terrainBaseHex: string;
  terrainAccentHex: string;
  curbColorA: string;
  curbColorB: string;
  barrierColor: number;
  sceneryType: 'mediterranean' | 'alpine' | 'harbor';
  hasWater: boolean;
  waterLevel: number;
  waterColor: number;
}

export interface TrackConfig {
  id: TrackId;
  name: string;
  location: string;
  surfaceLabel: string;
  lengthLabel: string;
  difficulty: string;
  description: string;
  totalLaps: number;
  roadWidth: number;
  shoulderWidth: number;
  surfaceGrip: number;
  asphaltTint: string;
  controlPoints: [number, number, number][];
  theme: TrackEnvironmentTheme;
}

export interface TrackSample {
  t: number;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  curvature: number;
}

export interface RacerStandingsEntry {
  id: string;
  name: string;
  carName: string;
  cssColor: string;
  isPlayer: boolean;
  position: number;
  lap: number;
  totalProgress: number;
  bestLapMs: number | null;
  finishTimeMs: number | null;
  finished: boolean;
}

export interface MinimapBlip {
  x: number;
  z: number;
  isPlayer: boolean;
  color: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  trackId: TrackId;
  cameraMode: CameraMode;
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: number;
  lap: number;
  totalLaps: number;
  position: number;
  totalCars: number;
  raceTimeMs: number;
  currentLapMs: number;
  bestLapMs: number | null;
  lastLapMs: number | null;
  countdownValue: number;
  isDrifting: boolean;
  offTrack: boolean;
  wrongWay: boolean;
  newBestBanner: boolean;
  standings: RacerStandingsEntry[];
  minimapPath: { x: number; z: number }[];
  minimapBlips: MinimapBlip[];
  muted: boolean;
}

export interface ControlInputs {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
}

export const CAR_SPECS: CarSpec[] = [
  {
    id: 'veloce_gt3',
    name: 'Veloce GT3',
    drivetrain: 'RWD',
    tagline: 'Balanced mid-engine chassis with progressive tail slip',
    topSpeedKmh: 286,
    engineForce: 15800,
    brakeForce: 23500,
    mass: 1280,
    cornerGrip: 1.08,
    driftSlipFactor: 0.92,
    paintHex: 0xdc2626,
    accentHex: 0xf59e0b,
    cssColor: '#dc2626',
    statSpeed: 88,
    statHandling: 90,
    statAccel: 86,
  },
  {
    id: 'apex_awd',
    name: 'Kurogane AWD-R',
    drivetrain: 'AWD',
    tagline: 'All-wheel traction for alpine switchbacks and damp streets',
    topSpeedKmh: 274,
    engineForce: 16400,
    brakeForce: 24200,
    mass: 1360,
    cornerGrip: 1.15,
    driftSlipFactor: 0.78,
    paintHex: 0x0284c7,
    accentHex: 0x38bdf8,
    cssColor: '#0284c7',
    statSpeed: 84,
    statHandling: 95,
    statAccel: 92,
  },
  {
    id: 'corsa_proto',
    name: 'Corsa LM-8',
    drivetrain: 'RWD',
    tagline: 'High-downforce prototype built for long straights and fast sweepers',
    topSpeedKmh: 302,
    engineForce: 17100,
    brakeForce: 25000,
    mass: 1210,
    cornerGrip: 1.11,
    driftSlipFactor: 0.98,
    paintHex: 0xd97706,
    accentHex: 0xfef08a,
    cssColor: '#d97706',
    statSpeed: 96,
    statHandling: 86,
    statAccel: 91,
  },
];

export const AI_DRIVERS = [
  { name: 'M. Laurent', carName: 'Alpine V8', paintHex: 0x0ea5e9, accentHex: 0xe0f2fe, cssColor: '#0ea5e9', skill: 0.96 },
  { name: 'K. Takahashi', carName: 'Sakura R-Spec', paintHex: 0x10b981, accentHex: 0xd1fae5, cssColor: '#10b981', skill: 0.93 },
  { name: 'E. Lindqvist', carName: 'Nordic GT', paintHex: 0xf59e0b, accentHex: 0xfef3c7, cssColor: '#f59e0b', skill: 0.90 },
  { name: 'L. Moretti', carName: 'Scuderia 488', paintHex: 0xe11d48, accentHex: 0xffe4e6, cssColor: '#e11d48', skill: 0.87 },
  { name: 'S. Vance', carName: 'Apex Carbon', paintHex: 0x64748b, accentHex: 0xf1f5f9, cssColor: '#94a3b8', skill: 0.84 },
];
