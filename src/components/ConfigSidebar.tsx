import { CANNON_PRESETS, MC_VERSIONS, sanitizeNamespace } from '../lib/presets';
import type { CannonConfig, McVersionKey, TriggerMode } from '../types/cannon';

interface ConfigSidebarProps {
  config: CannonConfig;
  activePresetId: string | null;
  onChange: (patch: Partial<CannonConfig>, isCustom?: boolean) => void;
  onApplyPreset: (presetId: string) => void;
}

interface SliderRowProps {
  label: string;
  value: number;
  displayValue: string;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}

function SliderRow({ label, value, displayValue, min, max, step, onChange }: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <label className="text-[#334155] font-medium">{label}</label>
        <span className="font-mono tabular-nums text-[12px] text-[#0F172A] font-medium">
          {displayValue}
        </span>
      </div>
      <input
        type="range"
        className="studio-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({ label, checked, onChange }: ToggleRowProps) {
  return (
    <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
      <span className="text-[13px] text-[#334155]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83226] ${
          checked ? 'bg-[#0F172A]' : 'bg-[#CBD5E1]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </label>
  );
}

export function ConfigSidebar({
  config,
  activePresetId,
  onChange,
  onApplyPreset,
}: ConfigSidebarProps) {
  const triggerOptions: Array<{ id: TriggerMode; label: string }> = [
    { id: 'auto', label: 'Auto' },
    { id: 'burst', label: 'Burst' },
    { id: 'single', label: 'Single' },
  ];

  return (
    <aside className="w-full lg:w-[320px] shrink-0 bg-white border border-[#E2E5EB] rounded-xl p-5 space-y-6 h-fit">
      {/* Presets */}
      <section className="space-y-2.5">
        <h3 className="text-[13px] font-semibold text-[#0F172A]">Presets</h3>
        <div className="grid grid-cols-1 gap-1">
          {CANNON_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.id)}
                className={`flex items-baseline justify-between gap-2 text-left px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83226] ${
                  isActive
                    ? 'bg-[#FDF3F2] text-[#991B1B] font-semibold'
                    : 'text-[#334155] hover:bg-[#F1F5F9]'
                }`}
              >
                <span className="truncate">{preset.name}</span>
                <span
                  className={`text-[11px] truncate ${
                    isActive ? 'text-[#C83226]' : 'text-[#94A3B8]'
                  }`}
                >
                  {preset.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="h-px bg-[#ECEFF4]" />

      {/* Datapack Target */}
      <section className="space-y-3.5">
        <h3 className="text-[13px] font-semibold text-[#0F172A]">Datapack Target</h3>
        <div className="space-y-1">
          <label htmlFor="ns-input" className="block text-[12px] font-medium text-[#64748B]">
            Namespace
          </label>
          <input
            id="ns-input"
            type="text"
            value={config.namespace}
            onChange={(e) => onChange({ namespace: sanitizeNamespace(e.target.value) }, false)}
            spellCheck={false}
            className="w-full px-3 py-2 text-[13px] font-mono bg-[#F8FAFC] border border-[#E2E5EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="mc-version" className="block text-[12px] font-medium text-[#64748B]">
            Minecraft Java Version
          </label>
          <select
            id="mc-version"
            value={config.versionTarget}
            onChange={(e) =>
              onChange({ versionTarget: e.target.value as McVersionKey }, false)
            }
            className="w-full px-3 py-2 text-[13px] bg-[#F8FAFC] border border-[#E2E5EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A] cursor-pointer"
          >
            {MC_VERSIONS.map((v) => (
              <option key={v.key} value={v.key}>
                {v.label} — {v.summary}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="h-px bg-[#ECEFF4]" />

      {/* Lever Trigger Mode */}
      <section className="space-y-3">
        <h3 className="text-[13px] font-semibold text-[#0F172A]">Lever Behavior</h3>
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
          {triggerOptions.map((opt) => {
            const active = config.triggerMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ triggerMode: opt.id })}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83226] ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-xs font-semibold'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-[#64748B] leading-relaxed">
          {config.triggerMode === 'auto'
            ? 'Repeats automatically while the lever stays flipped on.'
            : config.triggerMode === 'burst'
              ? 'Fires a timed burst per flip. Flip off to re-arm.'
              : 'Fires once per lever flip. Flip off and back on to fire again.'}
        </p>

        {config.triggerMode === 'burst' && (
          <SliderRow
            label="Shots per burst"
            value={config.burstCount}
            displayValue={`${config.burstCount}`}
            min={2}
            max={8}
            step={1}
            onChange={(burstCount) => onChange({ burstCount })}
          />
        )}

        <SliderRow
          label="Fire interval"
          value={config.intervalTicks}
          displayValue={`${config.intervalTicks}t (${(config.intervalTicks / 20).toFixed(2)}s)`}
          min={5}
          max={100}
          step={1}
          onChange={(intervalTicks) => onChange({ intervalTicks })}
        />
      </section>

      <div className="h-px bg-[#ECEFF4]" />

      {/* Ballistics */}
      <section className="space-y-4">
        <h3 className="text-[13px] font-semibold text-[#0F172A]">Ballistics &amp; Payload</h3>
        <SliderRow
          label="Horizontal speed"
          value={config.horizontalSpeed}
          displayValue={`${config.horizontalSpeed.toFixed(2)} b/t`}
          min={0.2}
          max={2.8}
          step={0.05}
          onChange={(horizontalSpeed) => onChange({ horizontalSpeed })}
        />
        <SliderRow
          label="Vertical launch"
          value={config.verticalSpeed}
          displayValue={`${config.verticalSpeed.toFixed(2)} b/t`}
          min={0}
          max={1.6}
          step={0.02}
          onChange={(verticalSpeed) => onChange({ verticalSpeed })}
        />
        <SliderRow
          label="Fuse time"
          value={config.fuseTicks}
          displayValue={`${config.fuseTicks}t (${(config.fuseTicks / 20).toFixed(2)}s)`}
          min={10}
          max={120}
          step={1}
          onChange={(fuseTicks) => onChange({ fuseTicks })}
        />
        <SliderRow
          label="Explosion power"
          value={config.explosionPower}
          displayValue={config.explosionPower === 0 ? '0 (Safe)' : config.explosionPower.toFixed(1)}
          min={0}
          max={16}
          step={0.5}
          onChange={(explosionPower) => onChange({ explosionPower })}
        />
        <SliderRow
          label="Volley shells"
          value={config.volleyCount}
          displayValue={`${config.volleyCount}`}
          min={1}
          max={5}
          step={1}
          onChange={(volleyCount) => onChange({ volleyCount })}
        />
        {config.volleyCount > 1 && (
          <SliderRow
            label="Lateral spread"
            value={config.spread}
            displayValue={`${config.spread.toFixed(2)} b/t`}
            min={0.02}
            max={0.35}
            step={0.01}
            onChange={(spread) => onChange({ spread })}
          />
        )}
      </section>

      <div className="h-px bg-[#ECEFF4]" />

      {/* Effects & Safety */}
      <section className="space-y-1">
        <h3 className="text-[13px] font-semibold text-[#0F172A] mb-2">Effects &amp; Safety</h3>
        <ToggleRow
          label="Firing sound effects"
          checked={config.enableSound}
          onChange={(enableSound) => onChange({ enableSound })}
        />
        <ToggleRow
          label="Muzzle flash particles"
          checked={config.enableParticles}
          onChange={(enableParticles) => onChange({ enableParticles })}
        />
        <ToggleRow
          label="Propellant flash TNT (0 power)"
          checked={config.enablePropellantFlash}
          onChange={(enablePropellantFlash) => onChange({ enablePropellantFlash })}
        />
        <ToggleRow
          label="Reset cooldown on lever off"
          checked={config.resetCooldownOnOff}
          onChange={(resetCooldownOnOff) => onChange({ resetCooldownOnOff })}
        />
        <ToggleRow
          label="Actionbar shot indicator"
          checked={config.enableActionbar}
          onChange={(enableActionbar) => onChange({ enableActionbar })}
        />
        <ToggleRow
          label="Remove marker if lever broken"
          checked={config.autoCleanupOnBreak}
          onChange={(autoCleanupOnBreak) => onChange({ autoCleanupOnBreak })}
        />
      </section>
    </aside>
  );
}
