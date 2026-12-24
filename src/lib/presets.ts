import type { CannonConfig, CannonPreset, McVersionKey, McVersionSpec } from '../types/cannon';

export const MC_VERSIONS: McVersionSpec[] = [
  {
    key: '26.1-26.4',
    label: '26.1 – 26.4+',
    minFormat: [101, 1],
    maxFormat: [129, 0],
    summary: 'Wide 26.x compatibility (formats 101.1 to 129.0)',
  },
  {
    key: '26.1',
    label: '26.1',
    minFormat: [101, 1],
    maxFormat: [101, 1],
    summary: 'Tiny Takeover drop (format 101.1)',
  },
  {
    key: '26.2',
    label: '26.2',
    minFormat: [107, 1],
    maxFormat: [107, 1],
    summary: 'Format 107.1',
  },
  {
    key: '26.3',
    label: '26.3',
    minFormat: [121, 0],
    maxFormat: [121, 0],
    summary: 'Format 121.0',
  },
  {
    key: '26.4',
    label: '26.4',
    minFormat: [129, 0],
    maxFormat: [129, 0],
    summary: 'Format 129.0',
  },
];

export const DEFAULT_CONFIG: CannonConfig = {
  namespace: 'tnt_cannon',
  packName: 'Repeatable TNT Cannon',
  versionTarget: '26.1-26.4',
  triggerMode: 'auto',
  horizontalSpeed: 1.35,
  verticalSpeed: 0.48,
  fuseTicks: 50,
  intervalTicks: 24,
  burstCount: 3,
  explosionPower: 4.0,
  volleyCount: 1,
  spread: 0.08,
  muzzleHeight: 0.65,
  muzzleDistance: 4.3,
  enableSound: true,
  enableParticles: true,
  enablePropellantFlash: true,
  resetCooldownOnOff: true,
  enableActionbar: true,
  autoCleanupOnBreak: false,
};

export const CANNON_PRESETS: CannonPreset[] = [
  {
    id: 'standard',
    name: 'Standard Repeater',
    subtitle: 'Balanced 35-block arc, 1.2s cycle',
    patch: {
      triggerMode: 'auto',
      horizontalSpeed: 1.35,
      verticalSpeed: 0.48,
      fuseTicks: 50,
      intervalTicks: 24,
      explosionPower: 4.0,
      volleyCount: 1,
      spread: 0.08,
      enablePropellantFlash: true,
    },
  },
  {
    id: 'mortar',
    name: 'Long-Range Mortar',
    subtitle: 'High lob clearing tall walls',
    patch: {
      triggerMode: 'single',
      horizontalSpeed: 1.65,
      verticalSpeed: 0.92,
      fuseTicks: 68,
      intervalTicks: 30,
      explosionPower: 5.5,
      volleyCount: 1,
      spread: 0.05,
      enablePropellantFlash: true,
    },
  },
  {
    id: 'autocannon',
    name: 'Rapid Autocannon',
    subtitle: 'High-cadence low-arc fire',
    patch: {
      triggerMode: 'auto',
      horizontalSpeed: 1.9,
      verticalSpeed: 0.28,
      fuseTicks: 26,
      intervalTicks: 8,
      explosionPower: 3.0,
      volleyCount: 1,
      spread: 0.06,
      enablePropellantFlash: false,
    },
  },
  {
    id: 'barrage',
    name: 'Siege Barrage',
    subtitle: '3-shell fan volley burst',
    patch: {
      triggerMode: 'burst',
      burstCount: 3,
      horizontalSpeed: 1.5,
      verticalSpeed: 0.56,
      fuseTicks: 46,
      intervalTicks: 18,
      explosionPower: 4.5,
      volleyCount: 3,
      spread: 0.14,
      enablePropellantFlash: true,
    },
  },
  {
    id: 'training',
    name: 'Safe Range',
    subtitle: 'Zero block damage for testing',
    patch: {
      triggerMode: 'auto',
      horizontalSpeed: 1.25,
      verticalSpeed: 0.45,
      fuseTicks: 44,
      intervalTicks: 20,
      explosionPower: 0.0,
      volleyCount: 1,
      spread: 0.04,
      enablePropellantFlash: true,
    },
  },
];

export function sanitizeNamespace(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return cleaned.length > 0 ? cleaned : 'tnt_cannon';
}

export function getVersionSpec(key: McVersionKey): McVersionSpec {
  return MC_VERSIONS.find((v) => v.key === key) ?? MC_VERSIONS[0];
}
