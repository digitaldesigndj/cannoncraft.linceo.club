import { useEffect, useRef, useState } from 'react';
import { Power, RotateCcw, Crosshair } from 'lucide-react';
import { MC_AIR_DRAG, MC_GRAVITY, MC_GROUND_DRAG, MC_GROUND_RESTITUTION } from '../lib/ballistics';
import type { BallisticSummary, CannonConfig } from '../types/cannon';

interface SimulatorCanvasProps {
  config: CannonConfig;
  summary: BallisticSummary;
  leverOn: boolean;
  onToggleLever: () => void;
  onShotCountChange?: (count: number) => void;
}

interface ActiveShell {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ticksLeft: number;
  maxFuse: number;
  trail: Array<{ x: number; y: number }>;
}

interface ActiveBlast {
  x: number;
  y: number;
  age: number; // ticks
  maxAge: number;
  power: number;
}

interface ActiveParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  kind: 'flame' | 'smoke';
}

interface SimState {
  accumMs: number;
  cooldown: number;
  armed: boolean;
  burstRemaining: number;
  shotsFired: number;
  recoil: number; // 0..1
  nextShellId: number;
  shells: ActiveShell[];
  blasts: ActiveBlast[];
  particles: ActiveParticle[];
  leverOn: boolean;
}

export function SimulatorCanvas({
  config,
  summary,
  leverOn,
  onToggleLever,
  onShotCountChange,
}: SimulatorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef<CannonConfig>(config);
  const summaryRef = useRef<BallisticSummary>(summary);
  const onShotRef = useRef(onShotCountChange);
  const [shotsDisplay, setShotsDisplay] = useState(0);
  const [cooldownDisplay, setCooldownDisplay] = useState(0);
  const lastCooldownRef = useRef(0);

  const simRef = useRef<SimState>({
    accumMs: 0,
    cooldown: 0,
    armed: true,
    burstRemaining: 0,
    shotsFired: 0,
    recoil: 0,
    nextShellId: 1,
    shells: [],
    blasts: [],
    particles: [],
    leverOn,
  });

  // Keep refs synchronized without tearing down RAF loop
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    summaryRef.current = summary;
  }, [summary]);

  useEffect(() => {
    onShotRef.current = onShotCountChange;
  }, [onShotCountChange]);

  useEffect(() => {
    const sim = simRef.current;
    sim.leverOn = leverOn;
    if (!leverOn) {
      sim.armed = true;
      sim.burstRemaining = 0;
      if (configRef.current.resetCooldownOnOff) {
        sim.cooldown = 0;
        setCooldownDisplay(0);
      }
    }
  }, [leverOn]);

  const spawnVolley = () => {
    const cfg = configRef.current;
    const sim = simRef.current;
    sim.shotsFired += 1;
    sim.recoil = 1;
    sim.cooldown = Math.max(1, Math.round(cfg.intervalTicks));
    setShotsDisplay(sim.shotsFired);
    onShotRef.current?.(sim.shotsFired);

    const count = Math.max(1, Math.min(5, Math.round(cfg.volleyCount)));
    for (let i = 0; i < count; i++) {
      const jitterY = count === 1 ? 0 : (i - (count - 1) / 2) * 0.025;
      const jitterX = count === 1 ? 0 : (i - (count - 1) / 2) * 0.05;
      sim.shells.push({
        id: sim.nextShellId++,
        x: cfg.muzzleDistance + jitterX,
        y: Math.max(0.1, cfg.muzzleHeight + jitterY),
        vx: cfg.horizontalSpeed + jitterX * 0.25,
        vy: cfg.verticalSpeed + jitterY,
        ticksLeft: Math.max(1, Math.round(cfg.fuseTicks)),
        maxFuse: Math.max(1, Math.round(cfg.fuseTicks)),
        trail: [{ x: cfg.muzzleDistance, y: Math.max(0.1, cfg.muzzleHeight) }],
      });
    }

    if (cfg.enableParticles) {
      for (let i = 0; i < 10; i++) {
        sim.particles.push({
          x: cfg.muzzleDistance,
          y: cfg.muzzleHeight,
          vx: 0.12 + Math.random() * 0.42,
          vy: (Math.random() - 0.35) * 0.22,
          age: 0,
          maxAge: 8 + Math.floor(Math.random() * 8),
          kind: i < 5 ? 'flame' : 'smoke',
        });
      }
      if (cfg.enablePropellantFlash) {
        sim.particles.push({
          x: 2.1,
          y: 0.55,
          vx: 0.02,
          vy: 0.09,
          age: 0,
          maxAge: 10,
          kind: 'flame',
        });
      }
    }
  };

  const handleReset = () => {
    const sim = simRef.current;
    sim.shells = [];
    sim.blasts = [];
    sim.particles = [];
    sim.cooldown = 0;
    sim.shotsFired = 0;
    sim.burstRemaining = 0;
    sim.armed = true;
    setShotsDisplay(0);
    lastCooldownRef.current = 0;
    setCooldownDisplay(0);
    onShotRef.current?.(0);
  };

  const handleSingleTest = () => {
    spawnVolley();
  };

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const stepTick = () => {
      const cfg = configRef.current;
      const sim = simRef.current;

      // Mirror exact cannon_tick.mcfunction state machine at 20 TPS
      if (!sim.leverOn) {
        sim.armed = true;
        if (cfg.triggerMode === 'burst') sim.burstRemaining = 0;
        if (cfg.resetCooldownOnOff) {
          sim.cooldown = 0;
        } else if (sim.cooldown > 0) {
          sim.cooldown -= 1;
        }
      } else {
        if (sim.cooldown > 0) sim.cooldown -= 1;

        if (cfg.triggerMode === 'auto') {
          if (sim.cooldown <= 0) spawnVolley();
        } else if (cfg.triggerMode === 'single') {
          if (sim.armed && sim.cooldown <= 0) {
            sim.armed = false;
            spawnVolley();
          }
        } else {
          if (sim.armed) {
            sim.armed = false;
            sim.burstRemaining = Math.max(1, Math.round(cfg.burstCount));
          }
          if (sim.burstRemaining > 0 && sim.cooldown <= 0) {
            sim.burstRemaining -= 1;
            spawnVolley();
          }
        }
      }

      if (sim.cooldown !== lastCooldownRef.current) {
        lastCooldownRef.current = sim.cooldown;
        setCooldownDisplay(sim.cooldown);
      }

      // Advance recoil decay
      sim.recoil *= 0.72;
      if (sim.recoil < 0.01) sim.recoil = 0;

      // Advance active TNT shells with exact vanilla Java physics
      const remainingShells: ActiveShell[] = [];
      for (const s of sim.shells) {
        s.vy -= MC_GRAVITY;
        s.x += s.vx;
        s.y += s.vy;
        if (s.y <= 0) {
          s.y = 0;
          if (Math.abs(s.vy) > 0.05) {
            s.vy *= MC_GROUND_RESTITUTION;
          } else {
            s.vy = 0;
          }
          s.vx *= MC_GROUND_DRAG;
        }
        s.vx *= MC_AIR_DRAG;
        s.vy *= MC_AIR_DRAG;
        s.ticksLeft -= 1;
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 18) s.trail.shift();

        if (s.ticksLeft <= 0) {
          sim.blasts.push({
            x: s.x,
            y: s.y,
            age: 0,
            maxAge: 14,
            power: cfg.explosionPower,
          });
        } else {
          remainingShells.push(s);
        }
      }
      sim.shells = remainingShells;

      // Advance blasts
      sim.blasts = sim.blasts.filter((b) => {
        b.age += 1;
        return b.age < b.maxAge;
      });

      // Advance particles
      sim.particles = sim.particles.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.88;
        p.vy += p.kind === 'smoke' ? 0.015 : 0.005;
        p.age += 1;
        return p.age < p.maxAge;
      });
    };

    const draw = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = container.clientWidth;
      const height = 360;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const cfg = configRef.current;
      const sum = summaryRef.current;
      const sim = simRef.current;

      // Background blueprint paper
      ctx.fillStyle = '#FAFBFD';
      ctx.fillRect(0, 0, width, height);

      // Dynamic coordinate scaling to keep full trajectory + blast radius comfortable
      const padLeft = 56;
      const padRight = 36;
      const padTop = 34;
      const padBottom = 46;
      const plotW = width - padLeft - padRight;
      const plotH = height - padTop - padBottom;

      const maxXWorld = Math.max(20, sum.rangeBlocks + sum.blastRadiusBlocks + 6);
      const maxYWorld = Math.max(12, sum.apexBlocks + 4.5);

      const scaleX = plotW / maxXWorld;
      const scaleY = plotH / maxYWorld;
      const scale = Math.min(scaleX, scaleY * 1.45);
      const toX = (wx: number) => padLeft + wx * scale;
      const toY = (wy: number) => height - padBottom - wy * scale;

      // Grid lines (choose clean block step)
      const gridStep = maxXWorld > 90 ? 10 : maxXWorld > 45 ? 5 : 2;
      ctx.strokeStyle = '#ECEFF4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 0; gx <= Math.ceil(plotW / scale); gx += gridStep) {
        const px = Math.round(toX(gx)) + 0.5;
        ctx.moveTo(px, padTop - 12);
        ctx.lineTo(px, toY(0));
      }
      const yStep = maxYWorld > 35 ? 10 : maxYWorld > 18 ? 5 : 2;
      for (let gy = 0; gy <= Math.ceil(plotH / scale); gy += yStep) {
        const py = Math.round(toY(gy)) + 0.5;
        ctx.moveTo(padLeft, py);
        ctx.lineTo(width - padRight, py);
      }
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = '#64748B';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (let gx = 0; gx <= Math.floor(plotW / scale); gx += gridStep) {
        ctx.fillText(`${gx}`, toX(gx), height - padBottom + 18);
      }
      ctx.textAlign = 'right';
      for (let gy = 0; gy <= Math.floor(plotH / scale); gy += yStep) {
        ctx.fillText(`${gy}`, padLeft - 10, toY(gy) + 4);
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText('Distance from lever (blocks)', padLeft + plotW / 2, height - 10);

      // Ground plane
      const groundY = toY(0);
      ctx.fillStyle = '#E8ECF2';
      ctx.fillRect(padLeft, groundY, width - padLeft - padRight, 6);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padLeft, groundY);
      ctx.lineTo(width - padRight, groundY);
      ctx.stroke();

      // Predicted blast radius circle
      if (sum.blastRadiusBlocks > 0) {
        const dx = toX(sum.detonationX);
        const dy = toY(sum.detonationY);
        const r = sum.blastRadiusBlocks * scale;
        ctx.save();
        ctx.fillStyle = 'rgba(200, 50, 38, 0.08)';
        ctx.strokeStyle = 'rgba(200, 50, 38, 0.35)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Predicted trajectory arc
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.75;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      sum.points.forEach((pt, idx) => {
        const px = toX(pt.x);
        const py = toY(pt.y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();

      // Tick markers along arc (every 10 ticks)
      sum.points.forEach((pt) => {
        if (pt.tick > 0 && pt.tick % 10 === 0 && pt.tick < sum.flightTicks) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(toX(pt.x), toY(pt.y), 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      });

      // Apex crosshair label
      const apexPt = sum.points.reduce(
        (best, cur) => (cur.y > best.y ? cur : best),
        sum.points[0],
      );
      if (apexPt && apexPt.y > 1.2) {
        const ax = toX(apexPt.x);
        const ay = toY(apexPt.y);
        ctx.fillStyle = '#475569';
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`Apex ${sum.apexBlocks}b`, ax, Math.max(16, ay - 10));
      }

      // Detonation crosshair
      const endX = toX(sum.detonationX);
      const endY = toY(sum.detonationY);
      ctx.strokeStyle = '#C83226';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(endX - 6, endY);
      ctx.lineTo(endX + 6, endY);
      ctx.moveTo(endX, endY - 6);
      ctx.lineTo(endX, endY + 6);
      ctx.stroke();
      ctx.fillStyle = '#C83226';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = endX > width - 120 ? 'right' : 'left';
      const labelOffset = endX > width - 120 ? -10 : 10;
      ctx.fillText(
        `${sum.rangeBlocks}b · ${sum.detonationType === 'airburst' ? 'airburst' : 'impact'}`,
        endX + labelOffset,
        Math.max(20, endY - 8),
      );

      // Cannon block silhouette (with recoil kickback!)
      const kick = sim.recoil * 0.25;
      const drawBlock = (wx: number, wy: number, w: number, h: number, fill: string, stroke: string) => {
        const bx = toX(wx - kick);
        const by = toY(wy + h);
        const bw = Math.max(3, w * scale);
        const bh = Math.max(3, h * scale);
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);
      };

      // Pedestal under lever (does not recoil)
      const pedX = toX(-0.5);
      const pedY = toY(0);
      ctx.fillStyle = '#475569';
      ctx.fillRect(pedX, pedY, Math.max(5, scale), Math.max(4, 0.35 * scale));

      // Obsidian floor & iron breech & barrel rails
      drawBlock(0.5, -0.25, 4.0, 0.25, '#1E1B2E', '#0F172A');
      drawBlock(0.5, 0, 1.0, 1.0, '#CBD5E1', '#64748B'); // iron breech
      drawBlock(1.5, 0, 2.5, 0.9, '#334155', '#1E293B'); // blackstone rail
      drawBlock(4.0, 0, 0.6, 0.95, '#94A3B8', '#475569'); // iron muzzle collar

      // Interactive lever handle at x = 0, y = 0
      const leverBaseX = toX(0);
      const leverBaseY = toY(0);
      const leverLen = Math.max(18, Math.min(28, scale * 1.4));
      const leverAngle = sim.leverOn ? -0.62 : 0.62;
      ctx.fillStyle = '#334155';
      ctx.fillRect(leverBaseX - 5, leverBaseY - 4, 10, 4);
      ctx.strokeStyle = sim.leverOn ? '#C83226' : '#475569';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(leverBaseX, leverBaseY - 2);
      ctx.lineTo(
        leverBaseX + Math.sin(leverAngle) * leverLen,
        leverBaseY - Math.cos(leverAngle) * leverLen,
      );
      ctx.stroke();
      ctx.fillStyle = sim.leverOn ? '#C83226' : '#64748B';
      ctx.beginPath();
      ctx.arc(
        leverBaseX + Math.sin(leverAngle) * leverLen,
        leverBaseY - Math.cos(leverAngle) * leverLen,
        4,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Cooldown ring under lever when armed & cooling down
      if (sim.cooldown > 0 && cfg.intervalTicks > 0) {
        const frac = 1 - sim.cooldown / cfg.intervalTicks;
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(leverBaseX - 18, groundY + 12, 36, 4);
        ctx.fillStyle = '#C83226';
        ctx.fillRect(leverBaseX - 18, groundY + 12, 36 * Math.max(0, Math.min(1, frac)), 4);
      }

      // Active particles (muzzle flash & smoke)
      for (const p of sim.particles) {
        const life = 1 - p.age / p.maxAge;
        const px = toX(p.x);
        const py = toY(p.y);
        if (p.kind === 'flame') {
          ctx.fillStyle = `rgba(234, 88, 12, ${life * 0.9})`;
          ctx.beginPath();
          ctx.arc(px, py, 2.5 + (1 - life) * 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(100, 116, 139, ${life * 0.45})`;
          ctx.beginPath();
          ctx.arc(px, py, 3.5 + (1 - life) * 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Active TNT shells in flight
      for (const s of sim.shells) {
        if (s.trail.length > 1) {
          ctx.strokeStyle = 'rgba(200, 50, 38, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          s.trail.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.y));
            else ctx.lineTo(toX(pt.x), toY(pt.y));
          });
          ctx.stroke();
        }
        const sx = toX(s.x);
        const sy = toY(s.y);
        const flashWhite = s.ticksLeft < 18 && s.ticksLeft % 4 < 2;
        const size = Math.max(7, Math.min(13, scale * 0.85));
        ctx.fillStyle = flashWhite ? '#FFFFFF' : '#DC2626';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.2;
        ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
        ctx.strokeRect(sx - size / 2, sy - size / 2, size, size);
        // Classic TNT white band
        if (!flashWhite) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(sx - size / 2 + 1, sy - size * 0.16, size - 2, size * 0.32);
        }
      }

      // Active explosion shockwaves
      for (const b of sim.blasts) {
        const progress = b.age / b.maxAge;
        const bx = toX(b.x);
        const by = toY(b.y);
        const maxR = Math.max(12, b.power * 1.15 * scale);
        const curR = maxR * (0.25 + progress * 0.85);
        ctx.fillStyle = `rgba(234, 88, 12, ${(1 - progress) * 0.38})`;
        ctx.beginPath();
        ctx.arc(bx, by, curR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(200, 50, 38, ${(1 - progress) * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, curR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(100, now - lastTime);
      lastTime = now;
      simRef.current.accumMs += dt;

      // Fixed 50ms step (Minecraft 20 ticks/sec)
      while (simRef.current.accumMs >= 50) {
        stepTick();
        simRef.current.accumMs -= 50;
      }

      draw();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="bg-white border border-[#E2E5EB] rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-[#ECEFF4]">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-display text-[15px] font-semibold text-[#0F172A] whitespace-nowrap">
            Ballistic Elevation Preview
          </h2>
          <span className="hidden sm:inline text-xs text-[#64748B] whitespace-nowrap">
            20 ticks/s · Vanilla TNT drag &amp; gravity
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLever}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83226] ${
              leverOn
                ? 'bg-[#C83226] text-white hover:bg-[#A8261C]'
                : 'bg-[#0F172A] text-white hover:bg-[#1E293B]'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {leverOn ? 'Lever On — Stop' : 'Flip Lever On'}
          </button>

          <button
            type="button"
            onClick={handleSingleTest}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
          >
            <Crosshair className="w-3.5 h-3.5" />
            Test Shot
          </button>

          <button
            type="button"
            onClick={handleReset}
            title="Clear active shells and shot counter"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Canvas viewport */}
      <div ref={containerRef} className="relative w-full">
        <canvas
          ref={canvasRef}
          onClick={onToggleLever}
          title="Click anywhere on the diagram to flip the lever"
          className="block w-full h-[360px] cursor-pointer"
        />
        <div className="pointer-events-none absolute top-3 right-4 flex items-center gap-3 text-xs font-mono tabular-nums text-[#64748B]">
          <span>Shots: {shotsDisplay}</span>
          {leverOn && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#C83226] font-medium">
                {config.triggerMode === 'auto'
                  ? `Next in ${cooldownDisplay}t`
                  : config.triggerMode === 'burst'
                    ? 'Burst armed'
                    : 'Flip off to re-arm'}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
