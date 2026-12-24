import type { BallisticSummary, CannonConfig, TrajectoryPoint } from '../types/cannon';

// Exact Minecraft Java Edition TNT entity physics constants (per 50ms game tick)
export const MC_GRAVITY = 0.04; // blocks / tick^2
export const MC_AIR_DRAG = 0.98; // velocity multiplier per tick in air
export const MC_GROUND_DRAG = 0.7; // horizontal multiplier on ground bounce
export const MC_GROUND_RESTITUTION = -0.5; // vertical bounce multiplier

/**
 * Simulates a primed minecraft:tnt entity tick-by-tick using vanilla Java physics.
 * Ground plane is y = 0 (base of cannon block pedestal).
 */
export function simulateTrajectory(config: CannonConfig): BallisticSummary {
  const points: TrajectoryPoint[] = [];

  let x = config.muzzleDistance;
  let y = Math.max(0.1, config.muzzleHeight);
  let vx = config.horizontalSpeed;
  let vy = config.verticalSpeed;
  let apex = y;
  let bounced = false;
  let detonationType: 'airburst' | 'ground' = 'airburst';

  const fuse = Math.max(1, Math.round(config.fuseTicks));
  points.push({ tick: 0, x, y, vx, vy, bounced: false });

  for (let tick = 1; tick <= fuse; tick++) {
    // 1. Gravity
    vy -= MC_GRAVITY;

    // 2. Move entity
    x += vx;
    y += vy;

    // 3. Ground collision (floor at y = 0)
    if (y <= 0) {
      y = 0;
      if (Math.abs(vy) > 0.05) {
        vy *= MC_GROUND_RESTITUTION;
        bounced = true;
      } else {
        vy = 0;
      }
      vx *= MC_GROUND_DRAG;
      detonationType = 'ground';
    }

    // 4. Air drag
    vx *= MC_AIR_DRAG;
    vy *= MC_AIR_DRAG;

    if (y > apex) {
      apex = y;
    }

    points.push({ tick, x, y, vx, vy, bounced });
  }

  const last = points[points.length - 1];
  const rangeFromLever = Math.max(0, last.x);
  const effectiveInterval =
    config.triggerMode === 'single' ? config.intervalTicks : Math.max(1, config.intervalTicks);
  const shotsPerMinute =
    config.triggerMode === 'single'
      ? 0
      : Math.round(((20 / effectiveInterval) * 60) * 10) / 10;

  return {
    points,
    rangeBlocks: Math.round(rangeFromLever * 10) / 10,
    apexBlocks: Math.round(apex * 10) / 10,
    flightTicks: fuse,
    flightSeconds: Math.round((fuse / 20) * 100) / 100,
    detonationType: last.y <= 0.65 || detonationType === 'ground' ? 'ground' : 'airburst',
    detonationX: last.x,
    detonationY: last.y,
    shotsPerMinute,
    // Vanilla TNT blast radius approximation for visual overlay
    blastRadiusBlocks: config.explosionPower <= 0 ? 0 : Math.round(config.explosionPower * 1.15 * 10) / 10,
  };
}
