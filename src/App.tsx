import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Check, Download } from 'lucide-react';
import { ConfigSidebar } from './components/ConfigSidebar';
import { DatapackExplorer } from './components/DatapackExplorer';
import { InstallGuide } from './components/InstallGuide';
import { SimulatorCanvas } from './components/SimulatorCanvas';
import { simulateTrajectory } from './lib/ballistics';
import { generateDatapackFiles } from './lib/datapackGenerator';
import { CANNON_PRESETS, DEFAULT_CONFIG, getVersionSpec, sanitizeNamespace } from './lib/presets';
import type { CannonConfig } from './types/cannon';

export function App() {
  const [config, setConfig] = useState<CannonConfig>(DEFAULT_CONFIG);
  const [activePresetId, setActivePresetId] = useState<string | null>('standard');
  const [leverOn, setLeverOn] = useState(false);
  const [exportState, setExportState] = useState<'idle' | 'working' | 'done'>('idle');

  const summary = useMemo(() => simulateTrajectory(config), [config]);
  const files = useMemo(() => generateDatapackFiles(config), [config]);
  const versionSpec = useMemo(() => getVersionSpec(config.versionTarget), [config.versionTarget]);

  const handleConfigChange = (patch: Partial<CannonConfig>, clearPreset = true) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    if (clearPreset) {
      setActivePresetId(null);
    }
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = CANNON_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setConfig((prev) => ({ ...prev, ...preset.patch }));
    setActivePresetId(preset.id);
  };

  const handleDownloadZip = async () => {
    if (exportState === 'working') return;
    setExportState('working');
    try {
      const zip = new JSZip();
      for (const file of files) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const ns = sanitizeNamespace(config.namespace);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${ns}-mc26.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setExportState('done');
      window.setTimeout(() => setExportState('idle'), 2200);
    } catch {
      setExportState('idle');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E5EB]">
        <div className="max-w-[1440px] mx-auto px-5 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#simulator"
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            Cannoncraft
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#64748B]">
            <a
              href="#simulator"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Simulator
            </a>
            <a
              href="#files"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Datapack Files
            </a>
            <a
              href="#install"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Install Guide
            </a>
          </nav>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={exportState === 'working'}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#C83226] hover:bg-[#A8261C] disabled:opacity-70 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83226]"
          >
            {exportState === 'done' ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Downloaded ZIP
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Download Datapack
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 lg:px-8 py-8 space-y-8">
        {/* Intro Heading */}
        <div className="space-y-2 max-w-3xl">
          <h1
            className="font-display font-bold tracking-tight text-[#0F172A]"
            style={{ fontSize: 'clamp(1.75rem, 2.8vw, 2.35rem)', textWrap: 'balance', lineHeight: 1.15 }}
          >
            Repeatable TNT Cannon Datapack Builder
          </h1>
          <p className="text-[14px] text-[#64748B] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Minecraft Java {versionSpec.label}</span>
            <span aria-hidden="true">·</span>
            <span>Lever-triggered automation</span>
            <span aria-hidden="true">·</span>
            <span>
              Format {versionSpec.minFormat[0]}.{versionSpec.minFormat[1]}
              {versionSpec.minFormat[0] !== versionSpec.maxFormat[0] ||
              versionSpec.minFormat[1] !== versionSpec.maxFormat[1]
                ? ` – ${versionSpec.maxFormat[0]}.${versionSpec.maxFormat[1]}`
                : ''}
            </span>
          </p>
        </div>

        {/* 2-Column Studio Grid */}
        <div className="flex flex-col lg:flex-row items-start gap-6">
          <ConfigSidebar
            config={config}
            activePresetId={activePresetId}
            onChange={handleConfigChange}
            onApplyPreset={handleApplyPreset}
          />

          <div className="flex-1 min-w-0 w-full space-y-6">
            {/* Simulator Anchor */}
            <section id="simulator" className="scroll-mt-24 space-y-4">
              <SimulatorCanvas
                config={config}
                summary={summary}
                leverOn={leverOn}
                onToggleLever={() => setLeverOn((prev) => !prev)}
              />

              {/* Full-width 4-column computed ballistics row */}
              <div className="bg-white border border-[#E2E5EB] rounded-xl grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#ECEFF4]">
                <div className="px-5 py-4 space-y-1">
                  <div className="text-[12px] text-[#64748B]">Predicted Range</div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-[#0F172A]">
                    {summary.rangeBlocks.toFixed(1)}{' '}
                    <span className="text-[12px] font-normal text-[#64748B]">blocks</span>
                  </div>
                </div>
                <div className="px-5 py-4 space-y-1">
                  <div className="text-[12px] text-[#64748B]">Apex Height</div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-[#0F172A]">
                    +{summary.apexBlocks.toFixed(1)}{' '}
                    <span className="text-[12px] font-normal text-[#64748B]">blocks</span>
                  </div>
                </div>
                <div className="px-5 py-4 space-y-1">
                  <div className="text-[12px] text-[#64748B]">Flight Time</div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-[#0F172A]">
                    {summary.flightTicks}t{' '}
                    <span className="text-[12px] font-normal text-[#64748B]">
                      ({summary.flightSeconds.toFixed(2)}s)
                    </span>
                  </div>
                </div>
                <div className="px-5 py-4 space-y-1">
                  <div className="text-[12px] text-[#64748B]">
                    {config.triggerMode === 'single' ? 'Trigger Mode' : 'Fire Rate'}
                  </div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-[#0F172A]">
                    {config.triggerMode === 'single' ? (
                      '1 / flip'
                    ) : (
                      <>
                        {summary.shotsPerMinute}{' '}
                        <span className="text-[12px] font-normal text-[#64748B]">/min</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Generated Datapack Explorer */}
            <section id="files" className="scroll-mt-24 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                  Generated Datapack Files
                </h2>
                <span className="text-[12px] text-[#64748B] font-mono">
                  {sanitizeNamespace(config.namespace)}-mc26.zip · {files.length} files
                </span>
              </div>
              <DatapackExplorer files={files} />
            </section>

            {/* Installation & In-Game Command Guide */}
            <section id="install" className="scroll-mt-24">
              <InstallGuide config={config} summary={summary} />
            </section>
          </div>
        </div>
      </main>

      {/* Quiet minimal footer */}
      <footer className="border-t border-[#E2E5EB] bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-[12px] text-[#64748B]">
          <span>
            Cannoncraft · Validated for Minecraft Java 26.1 – 26.4+ ({versionSpec.minFormat[0]}.{versionSpec.minFormat[1]}–{versionSpec.maxFormat[0]}.{versionSpec.maxFormat[1]})
          </span>
          <button
            type="button"
            onClick={handleDownloadZip}
            className="text-[#0F172A] font-medium hover:text-[#C83226] transition-colors cursor-pointer"
          >
            Export {sanitizeNamespace(config.namespace)}-mc26.zip
          </button>
        </div>
      </footer>
    </div>
  );
}

export default App;
