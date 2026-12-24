import { simulateTrajectory } from './ballistics';
import { getVersionSpec, sanitizeNamespace } from './presets';
import type { CannonConfig, DatapackFile } from '../types/cannon';

function fmtNum(value: number, decimals = 3): string {
  const rounded = Number(value.toFixed(decimals));
  // Ensure trailing ".0" for explicit double SNBT readability
  return Number.isInteger(rounded) ? `${rounded}.0` : `${rounded}`;
}

function fmtFloat(value: number): string {
  const rounded = Number(value.toFixed(1));
  return `${Number.isInteger(rounded) ? `${rounded}.0` : rounded}f`;
}

function buildCannonTickFunction(config: CannonConfig, ns: string): string {
  const lines: string[] = [
    `# Runs every game tick at each cannon lever marker (${config.triggerMode} mode)`,
  ];

  if (config.autoCleanupOnBreak) {
    lines.push(
      `execute unless block ~ ~ ~ minecraft:lever run kill @s`,
    );
  }

  lines.push(
    `# Cooldown timer (always ticks down while lever is off unless instant reset is enabled)`,
    `execute if block ~ ~ ~ minecraft:lever[powered=false] run scoreboard players set @s ${ns}_armed 1`,
  );

  if (config.triggerMode === 'burst') {
    lines.push(
      `execute if block ~ ~ ~ minecraft:lever[powered=false] run scoreboard players set @s ${ns}_burst 0`,
    );
  }

  if (config.resetCooldownOnOff) {
    lines.push(
      `execute if block ~ ~ ~ minecraft:lever[powered=false] run scoreboard players set @s ${ns}_cd 0`,
    );
  } else {
    lines.push(
      `execute if block ~ ~ ~ minecraft:lever[powered=false] if score @s ${ns}_cd matches 1.. run scoreboard players remove @s ${ns}_cd 1`,
    );
  }

  lines.push(
    ``,
    `# Tick cooldown while lever is powered`,
    `execute if block ~ ~ ~ minecraft:lever[powered=true] if score @s ${ns}_cd matches 1.. run scoreboard players remove @s ${ns}_cd 1`,
  );

  if (config.triggerMode === 'auto') {
    lines.push(
      ``,
      `# Continuous repeatable firing while lever stays ON`,
      `execute if block ~ ~ ~ minecraft:lever[powered=true] if score @s ${ns}_cd matches ..0 run function ${ns}:fire`,
    );
  } else if (config.triggerMode === 'single') {
    lines.push(
      ``,
      `# Fire once per lever flip; re-arms when lever is flipped OFF`,
      `execute if block ~ ~ ~ minecraft:lever[powered=true] if score @s ${ns}_armed matches 1 if score @s ${ns}_cd matches ..0 run function ${ns}:fire`,
    );
  } else {
    lines.push(
      ``,
      `# Load burst count on rising edge when lever flips ON`,
      `execute if block ~ ~ ~ minecraft:lever[powered=true] if score @s ${ns}_armed matches 1 run scoreboard players set @s ${ns}_burst ${config.burstCount}`,
      `execute if block ~ ~ ~ minecraft:lever[powered=true] if score @s ${ns}_armed matches 1 run scoreboard players set @s ${ns}_armed 0`,
      ``,
      `# Fire each burst shot at the configured interval`,
      `execute if block ~ ~ ~ minecraft:lever[powered=true] if score @s ${ns}_burst matches 1.. if score @s ${ns}_cd matches ..0 run function ${ns}:fire`,
    );
  }

  return lines.join('\n') + '\n';
}

function buildFireFunction(config: CannonConfig, ns: string): string {
  const mz = fmtNum(config.muzzleDistance, 2);
  const my = fmtNum(config.muzzleHeight, 2);
  const lines: string[] = [
    `# Fires a single volley and resets per-cannon cooldown`,
    `scoreboard players add @s ${ns}_shots 1`,
    `scoreboard players set @s ${ns}_cd ${config.intervalTicks}`,
  ];

  if (config.triggerMode === 'single') {
    lines.push(`scoreboard players set @s ${ns}_armed 0`);
  } else if (config.triggerMode === 'burst') {
    lines.push(`scoreboard players remove @s ${ns}_burst 1`);
  }

  if (config.enableSound) {
    lines.push(
      ``,
      `# Audio feedback`,
      `playsound minecraft:entity.generic.explode master @a[distance=..64] ^0 ^${my} ^${mz} 1.2 0.8`,
      `playsound minecraft:entity.tnt.primed master @a[distance=..32] ^0 ^${my} ^${mz} 0.9 1.1`,
    );
  }

  if (config.enableParticles) {
    lines.push(
      ``,
      `# Muzzle flash and smoke plume`,
      `particle minecraft:explosion_emitter ^0 ^${my} ^${mz} 0 0 0 0 1 normal`,
      `particle minecraft:flame ^0 ^${my} ^${mz} 0.3 0.25 0.3 0.08 18 normal`,
      `particle minecraft:large_smoke ^0 ^${my} ^${mz} 0.35 0.25 0.35 0.05 16 normal`,
    );
  }

  if (config.enablePropellantFlash) {
    lines.push(
      ``,
      `# Decorative non-destructive ignition flash inside barrel`,
      `summon minecraft:tnt ^0 ^0.35 ^2.1 {fuse:1,explosion_power:0.0f}`,
    );
  }

  lines.push(
    ``,
    `# Summon payload TNT shell(s)`,
    `function ${ns}:spawn_shell`,
  );

  if (config.enableActionbar) {
    lines.push(
      ``,
      `# Actionbar status cue (Minecraft 26.x SNBT text component)`,
      `title @a[distance=..24] actionbar {text:"Cannon fired",color:"gold"}`,
    );
  }

  return lines.join('\n') + '\n';
}

function buildSpawnShellFunction(config: CannonConfig, ns: string): string {
  const vh = config.horizontalSpeed;
  const vy = config.verticalSpeed;
  const fuse = Math.max(1, Math.round(config.fuseTicks));
  const power = fmtFloat(config.explosionPower);
  const my = fmtNum(config.muzzleHeight, 2);
  const mz = fmtNum(config.muzzleDistance, 2);

  const count = Math.max(1, Math.min(5, Math.round(config.volleyCount)));
  const lines: string[] = [
    `# Summons ${count} primed minecraft:tnt shell(s) oriented along cannon cardinal direction`,
    `# Uses lowercase fuse, float explosion_power, and double Motion vector for Minecraft Java 26+`,
  ];

  for (let i = 0; i < count; i++) {
    // Center index around 0 for symmetric fan volley
    const norm = count === 1 ? 0 : (i - (count - 1) / 2) / ((count - 1) / 2);
    const latSpeed = Number((norm * config.spread).toFixed(3));
    const latPos = Number((norm * 0.45).toFixed(2));

    if (count > 1) {
      lines.push(``, `# Shell ${i + 1} of ${count}`);
    }

    // Cardinal Motion vectors (matching Minecraft axes):
    // North = -Z (left is -X), East = +X (left is -Z), South = +Z (left is +X), West = -X (left is +Z)
    lines.push(
      `execute if entity @s[tag=${ns}_north] positioned ^${fmtNum(latPos, 2)} ^${my} ^${mz} run summon minecraft:tnt ~ ~ ~ {fuse:${fuse},explosion_power:${power},Motion:[${fmtNum(-latSpeed)}d,${fmtNum(vy)}d,${fmtNum(-vh)}d],Tags:["${ns}_shell"]}`,
      `execute if entity @s[tag=${ns}_east] positioned ^${fmtNum(latPos, 2)} ^${my} ^${mz} run summon minecraft:tnt ~ ~ ~ {fuse:${fuse},explosion_power:${power},Motion:[${fmtNum(vh)}d,${fmtNum(vy)}d,${fmtNum(-latSpeed)}d],Tags:["${ns}_shell"]}`,
      `execute if entity @s[tag=${ns}_south] positioned ^${fmtNum(latPos, 2)} ^${my} ^${mz} run summon minecraft:tnt ~ ~ ~ {fuse:${fuse},explosion_power:${power},Motion:[${fmtNum(latSpeed)}d,${fmtNum(vy)}d,${fmtNum(vh)}d],Tags:["${ns}_shell"]}`,
      `execute if entity @s[tag=${ns}_west] positioned ^${fmtNum(latPos, 2)} ^${my} ^${mz} run summon minecraft:tnt ~ ~ ~ {fuse:${fuse},explosion_power:${power},Motion:[${fmtNum(-vh)}d,${fmtNum(vy)}d,${fmtNum(latSpeed)}d],Tags:["${ns}_shell"]}`,
    );
  }

  return lines.join('\n') + '\n';
}

function buildPlaceFrameFunction(ns: string): string {
  const lines = [
    `# Builds an obsidian-lined TNT cannon frame oriented in the marker's facing direction`,
    `# Marker sits at ^0 ^0 ^0 (the trigger lever position)`,
    ``,
    `# Pedestal under trigger lever`,
    `setblock ^0 ^-1 ^0 minecraft:polished_deepslate`,
    `setblock ^0 ^0 ^0 minecraft:lever[face=floor,powered=false]`,
    ``,
    `# Reinforced cannon floor`,
    `fill ^-1 ^-1 ^1 ^1 ^-1 ^4 minecraft:obsidian`,
    ``,
    `# Breech iron block and hollow barrel rails`,
    `setblock ^0 ^0 ^1 minecraft:iron_block`,
    `fill ^-1 ^0 ^1 ^-1 ^0 ^3 minecraft:polished_blackstone_bricks`,
    `fill ^1 ^0 ^1 ^1 ^0 ^3 minecraft:polished_blackstone_bricks`,
    `fill ^0 ^0 ^2 ^0 ^0 ^4 minecraft:air`,
    ``,
    `# Muzzle collar`,
    `setblock ^-1 ^0 ^4 minecraft:iron_block`,
    `setblock ^1 ^0 ^4 minecraft:iron_block`,
    `setblock ^-1 ^1 ^1 minecraft:polished_blackstone_brick_slab[type=bottom]`,
    `setblock ^1 ^1 ^1 minecraft:polished_blackstone_brick_slab[type=bottom]`,
    ``,
    `# Initialize scoreboard state`,
    `scoreboard players set @s ${ns}_cd 0`,
    `scoreboard players set @s ${ns}_armed 1`,
    `scoreboard players set @s ${ns}_burst 0`,
    `scoreboard players set @s ${ns}_shots 0`,
  ];

  return lines.join('\n') + '\n';
}

function buildSetupHelperFunction(ns: string, isBindLever: boolean): string {
  const header = isBindLever
    ? [
        `# Turns the lever at your feet into a repeatable TNT cannon trigger`,
        `execute unless block ~ ~ ~ minecraft:lever run tellraw @s {text:"Stand directly on a lever block to bind a cannon.",color:"red"}`,
        `execute unless block ~ ~ ~ minecraft:lever run return 0`,
      ]
    : [
        `# Places a complete repeatable TNT cannon and trigger lever where you stand`,
        `# Clears space at lever position so it places cleanly`,
      ];

  const lines = [
    ...header,
    `execute align xyz positioned ~0.5 ~ ~0.5 run summon minecraft:marker ~ ~ ~ {Tags:["${ns}_cannon","${ns}_setup"]}`,
    ``,
    `# Snap orientation to player's closest cardinal direction (non-overlapping yaw sectors)`,
    `execute if entity @s[y_rotation=-45..45] as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] run tag @s add ${ns}_south`,
    `execute if entity @s[y_rotation=45.001..135] as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] run tag @s add ${ns}_west`,
    `execute if entity @s[y_rotation=-135..-45.001] as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] run tag @s add ${ns}_east`,
    `execute if entity @s[y_rotation=135.001..180] as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] run tag @s add ${ns}_north`,
    `execute if entity @s[y_rotation=-180..-135.001] as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] run tag @s add ${ns}_north`,
    ``,
    `# Rotate marker to exact cardinal yaw so local ^ ^ ^ coordinates align with block grid`,
    `execute as @e[type=minecraft:marker,tag=${ns}_setup,tag=${ns}_north,limit=1] at @s run tp @s ~ ~ ~ 180 0`,
    `execute as @e[type=minecraft:marker,tag=${ns}_setup,tag=${ns}_east,limit=1] at @s run tp @s ~ ~ ~ -90 0`,
    `execute as @e[type=minecraft:marker,tag=${ns}_setup,tag=${ns}_south,limit=1] at @s run tp @s ~ ~ ~ 0 0`,
    `execute as @e[type=minecraft:marker,tag=${ns}_setup,tag=${ns}_west,limit=1] at @s run tp @s ~ ~ ~ 90 0`,
    ``,
  ];

  if (isBindLever) {
    lines.push(
      `# Initialize scoreboard state on bound lever marker`,
      `execute as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] run scoreboard players set @s ${ns}_cd 0`,
      `execute as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] run scoreboard players set @s ${ns}_armed 1`,
      `execute as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] run scoreboard players set @s ${ns}_burst 0`,
      `execute as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] run scoreboard players set @s ${ns}_shots 0`,
      `tag @e[type=minecraft:marker,tag=${ns}_setup] remove ${ns}_setup`,
      `tellraw @s {text:"Lever bound to TNT cannon. Flip it ON to fire.",color:"green"}`,
    );
  } else {
    lines.push(
      `# Construct cannon blocks and lever`,
      `execute as @e[type=minecraft:marker,tag=${ns}_setup,limit=1] at @s run function ${ns}:place_frame`,
      `tag @e[type=minecraft:marker,tag=${ns}_setup] remove ${ns}_setup`,
      `tellraw @s {text:"TNT cannon placed. Flip the lever behind the barrel to fire.",color:"green"}`,
    );
  }

  return lines.join('\n') + '\n';
}

function buildTargetWallFunction(config: CannonConfig, ns: string): string {
  const ballistics = simulateTrajectory(config);
  const dist = Math.max(8, Math.round(ballistics.rangeBlocks));
  return [
    `# Builds a destructible stone brick test wall at the predicted landing distance (${dist} blocks)`,
    `execute as @e[type=minecraft:marker,tag=${ns}_cannon,sort=nearest,limit=1,distance=..16] at @s run fill ^-4 ^-1 ^${dist} ^4 ^4 ^${dist} minecraft:stone_bricks`,
    `execute as @e[type=minecraft:marker,tag=${ns}_cannon,sort=nearest,limit=1,distance=..16] at @s run setblock ^0 ^1 ^${dist} minecraft:target`,
    `execute as @e[type=minecraft:marker,tag=${ns}_cannon,sort=nearest,limit=1,distance=..16] run tellraw @p {text:"Built test target wall at ${dist} blocks.",color:"aqua"}`,
  ].join('\n') + '\n';
}

export function generateDatapackFiles(config: CannonConfig): DatapackFile[] {
  const ns = sanitizeNamespace(config.namespace);
  const spec = getVersionSpec(config.versionTarget);
  const ballistics = simulateTrajectory(config);

  const packMcmeta = JSON.stringify(
    {
      pack: {
        description: `${config.packName} — Repeatable lever-triggered TNT cannon (MC ${spec.label})`,
        min_format: spec.minFormat,
        max_format: spec.maxFormat,
      },
    },
    null,
    2,
  );

  const loadTag = JSON.stringify({ values: [`${ns}:load`] }, null, 2);
  const tickTag = JSON.stringify({ values: [`${ns}:tick`] }, null, 2);

  const loadFn = [
    `# Initializes per-cannon scoreboard objectives on /reload or world load`,
    `scoreboard objectives add ${ns}_cd dummy`,
    `scoreboard objectives add ${ns}_armed dummy`,
    `scoreboard objectives add ${ns}_burst dummy`,
    `scoreboard objectives add ${ns}_shots dummy`,
    `tellraw @a {text:"Loaded ${config.packName}. Run /function ${ns}:build to place a cannon.",color:"green"}`,
  ].join('\n') + '\n';

  const tickFn = [
    `# Checks every registered cannon lever marker each tick`,
    `execute as @e[type=minecraft:marker,tag=${ns}_cannon] at @s run function ${ns}:cannon_tick`,
  ].join('\n') + '\n';

  const removeFn = [
    `# Removes the nearest cannon trigger marker within 8 blocks`,
    `execute if entity @e[type=minecraft:marker,tag=${ns}_cannon,distance=..8] run tellraw @s {text:"Removed nearest cannon trigger marker.",color:"yellow"}`,
    `execute unless entity @e[type=minecraft:marker,tag=${ns}_cannon,distance=..8] run tellraw @s {text:"No cannon marker found within 8 blocks.",color:"red"}`,
    `kill @e[type=minecraft:marker,tag=${ns}_cannon,sort=nearest,limit=1,distance=..8]`,
  ].join('\n') + '\n';

  const readme = [
    `${config.packName}`,
    `Compatible with Minecraft Java Edition ${spec.label} (data pack format ${spec.minFormat[0]}.${spec.minFormat[1]} - ${spec.maxFormat[0]}.${spec.maxFormat[1]})`,
    ``,
    `INSTALL`,
    `1. Copy this ZIP file into .minecraft/saves/<your-world>/datapacks/`,
    `2. Open the world and run: /reload`,
    ``,
    `USAGE`,
    `- Place a ready-made cannon + lever facing your direction:`,
    `  /function ${ns}:build`,
    `- Or stand on any existing lever you built and bind it:`,
    `  /function ${ns}:bind_lever`,
    `- Spawn a destructible test wall at the predicted range (${ballistics.rangeBlocks} blocks):`,
    `  /function ${ns}:target_wall`,
    `- Remove the nearest cannon trigger marker:`,
    `  /function ${ns}:remove_nearest`,
    ``,
    `CONFIGURATION SUMMARY`,
    `- Trigger mode: ${config.triggerMode}`,
    `- Velocity: horizontal ${config.horizontalSpeed} b/t, vertical ${config.verticalSpeed} b/t`,
    `- Fuse: ${config.fuseTicks} ticks (${ballistics.flightSeconds}s)`,
    `- Cadence: ${config.intervalTicks} ticks between shots`,
    `- Explosion power: ${config.explosionPower}`,
    `- Volley size: ${config.volleyCount} shell(s)`,
    `- Predicted range: ${ballistics.rangeBlocks} blocks (${ballistics.detonationType})`,
    ``,
  ].join('\n');

  return [
    {
      path: 'pack.mcmeta',
      content: packMcmeta,
      language: 'json',
      description: `Pack manifest using modern min_format / max_format for Minecraft Java ${spec.label}.`,
    },
    {
      path: 'data/minecraft/tags/function/load.json',
      content: loadTag,
      language: 'json',
      description: 'Registers scoreboard setup on world load and /reload.',
    },
    {
      path: 'data/minecraft/tags/function/tick.json',
      content: tickTag,
      language: 'json',
      description: 'Runs the lever polling loop every game tick (20 Hz).',
    },
    {
      path: `data/${ns}/function/load.mcfunction`,
      content: loadFn,
      language: 'mcfunction',
      description: 'Creates scoreboard objectives for cooldown, arming, burst count, and shot tally.',
    },
    {
      path: `data/${ns}/function/tick.mcfunction`,
      content: tickFn,
      language: 'mcfunction',
      description: 'Dispatches cannon_tick at every active cannon marker entity.',
    },
    {
      path: `data/${ns}/function/cannon_tick.mcfunction`,
      content: buildCannonTickFunction(config, ns),
      language: 'mcfunction',
      description: 'Checks the lever powered state and manages repeatable firing cadence.',
    },
    {
      path: `data/${ns}/function/fire.mcfunction`,
      content: buildFireFunction(config, ns),
      language: 'mcfunction',
      description: 'Handles audio, muzzle particles, decorative ignition flash, and volley trigger.',
    },
    {
      path: `data/${ns}/function/spawn_shell.mcfunction`,
      content: buildSpawnShellFunction(config, ns),
      language: 'mcfunction',
      description: 'Summons primed TNT with lowercase fuse, explosion_power, and cardinal Motion vector.',
    },
    {
      path: `data/${ns}/function/build.mcfunction`,
      content: buildSetupHelperFunction(ns, false),
      language: 'mcfunction',
      description: 'Snaps to your facing direction and spawns a complete cannon frame and lever.',
    },
    {
      path: `data/${ns}/function/place_frame.mcfunction`,
      content: buildPlaceFrameFunction(ns),
      language: 'mcfunction',
      description: 'Places the obsidian barrel, iron breech, muzzle collar, and lever pedestal.',
    },
    {
      path: `data/${ns}/function/bind_lever.mcfunction`,
      content: buildSetupHelperFunction(ns, true),
      language: 'mcfunction',
      description: 'Binds any existing lever block you stand on into a repeatable cannon trigger.',
    },
    {
      path: `data/${ns}/function/target_wall.mcfunction`,
      content: buildTargetWallFunction(config, ns),
      language: 'mcfunction',
      description: `Builds a stone brick test wall at ${ballistics.rangeBlocks} blocks ahead of the cannon.`,
    },
    {
      path: `data/${ns}/function/remove_nearest.mcfunction`,
      content: removeFn,
      language: 'mcfunction',
      description: 'Cleanly deletes the nearest cannon marker entity within 8 blocks.',
    },
    {
      path: 'README.txt',
      content: readme,
      language: 'text',
      description: 'Quick in-game installation and command reference included in the ZIP.',
    },
  ];
}
