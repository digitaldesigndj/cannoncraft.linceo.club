import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { getVersionSpec, sanitizeNamespace } from '../lib/presets';
import type { BallisticSummary, CannonConfig } from '../types/cannon';

interface InstallGuideProps {
  config: CannonConfig;
  summary: BallisticSummary;
}

function CommandSnippet({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E5EB] rounded-lg">
      <code className="font-mono text-[13px] text-[#0F172A] truncate">{command}</code>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-[#166534]" />
            Copied
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" />
            Copy
          </>
        )}
      </button>
    </div>
  );
}

export function InstallGuide({ config, summary }: InstallGuideProps) {
  const ns = sanitizeNamespace(config.namespace);
  const spec = getVersionSpec(config.versionTarget);

  const steps = [
    {
      num: '01',
      title: 'Drop the ZIP into your world folder',
      body: `Download the datapack archive and move it directly into .minecraft/saves/<your-world>/datapacks/. No unzipping is required.`,
      command: null,
    },
    {
      num: '02',
      title: 'Reload the world datapacks',
      body: `Open your Minecraft Java ${spec.label} world with cheats enabled and run reload. This registers the scoreboard timers and 20 Hz tick loop.`,
      command: '/reload',
    },
    {
      num: '03',
      title: 'Place the cannon or bind your own lever',
      body: 'Stand where you want the lever to sit, look toward your target direction (North, East, South, or West), and run the build command.',
      command: `/function ${ns}:build`,
      secondaryLabel: 'Or stand directly on any existing lever you already placed:',
      secondaryCommand: `/function ${ns}:bind_lever`,
    },
    {
      num: '04',
      title: 'Flip the lever and test range',
      body: `Flip the lever ON to fire (${config.triggerMode === 'auto' ? `repeats every ${config.intervalTicks} ticks` : config.triggerMode === 'burst' ? `fires ${config.burstCount}-shot bursts` : 'fires once per flip'}). Flip OFF to stop. Optionally generate a stone test wall at ${Math.max(8, Math.round(summary.rangeBlocks))} blocks:`,
      command: `/function ${ns}:target_wall`,
      secondaryLabel: 'To cleanly delete the nearest cannon trigger marker:',
      secondaryCommand: `/function ${ns}:remove_nearest`,
    },
  ];

  return (
    <div className="bg-white border border-[#E2E5EB] rounded-xl p-6 space-y-6">
      <div className="space-y-1">
        <h2 className="font-display text-xl font-semibold text-[#0F172A]">
          Installation &amp; In-Game Commands
        </h2>
        <p className="text-[14px] text-[#64748B]">
          Generated for Minecraft Java {spec.label} · format {spec.minFormat[0]}.{spec.minFormat[1]}
          {spec.minFormat[0] !== spec.maxFormat[0] || spec.minFormat[1] !== spec.maxFormat[1]
            ? ` to ${spec.maxFormat[0]}.${spec.maxFormat[1]}`
            : ''}{' '}
          · singular <code className="font-mono text-[13px] text-[#334155]">function/</code> layout · SNBT text components
        </p>
      </div>

      <div className="divide-y divide-[#ECEFF4]">
        {steps.map((step) => (
          <div key={step.num} className="py-5 first:pt-2 last:pb-1 grid grid-cols-1 md:grid-cols-[52px_1fr] gap-2 md:gap-4">
            <div className="font-mono tabular-nums text-[13px] font-semibold text-[#C83226]">
              {step.num}
            </div>
            <div className="space-y-2.5">
              <h3 className="text-[15px] font-semibold text-[#0F172A]">{step.title}</h3>
              <p className="text-[14px] text-[#475569] leading-relaxed max-w-[68ch]">
                {step.body}
              </p>
              {step.command && <CommandSnippet command={step.command} />}
              {step.secondaryLabel && step.secondaryCommand && (
                <div className="pt-1 space-y-1.5">
                  <p className="text-[12px] text-[#64748B]">{step.secondaryLabel}</p>
                  <CommandSnippet command={step.secondaryCommand} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
