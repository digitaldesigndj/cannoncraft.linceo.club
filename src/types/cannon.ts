export type TriggerMode = 'auto' | 'burst' | 'single';

export type McVersionKey = '26.1-26.4' | '26.1' | '26.2' | '26.3' | '26.4';

export interface McVersionSpec {
  key: McVersionKey;
  label: string;
  minFormat: [number, number];
  maxFormat: [number, number];
  summary: string;
}

export interface CannonConfig {
  namespace: string;
  packName: string;
  versionTarget: McVersionKey;
  triggerMode: TriggerMode;
  horizontalSpeed: number; // blocks per tick
  verticalSpeed: number; // blocks per tick
  fuseTicks: number; // 20 ticks = 1 second
  intervalTicks: number; // ticks between shots
  burstCount: number; // shots fired per lever flip in burst mode
  explosionPower: number; // float, vanilla TNT = 4.0
  volleyCount: number; // simultaneous shells per shot (1-5)
  spread: number; // lateral velocity spread
  muzzleHeight: number; // Y offset above lever block center
  muzzleDistance: number; // forward offset from lever block center
  enableSound: boolean;
  enableParticles: boolean;
  enablePropellantFlash: boolean;
  resetCooldownOnOff: boolean;
  enableActionbar: boolean;
  autoCleanupOnBreak: boolean;
}

export interface CannonPreset {
  id: string;
  name: string;
  subtitle: string;
  patch: Partial<CannonConfig>;
}

export interface TrajectoryPoint {
  tick: number;
  x: number; // horizontal distance from lever (blocks)
  y: number; // height above lever base / ground (blocks)
  vx: number;
  vy: number;
  bounced: boolean;
}

export interface BallisticSummary {
  points: TrajectoryPoint[];
  rangeBlocks: number;
  apexBlocks: number;
  flightTicks: number;
  flightSeconds: number;
  detonationType: 'airburst' | 'ground';
  detonationX: number;
  detonationY: number;
  shotsPerMinute: number;
  blastRadiusBlocks: number;
}

export interface DatapackFile {
  path: string;
  content: string;
  language: 'json' | 'mcfunction' | 'text';
  description: string;
}
