import { useEffect, useState } from 'react';
import { Check, Copy, FileCode, FileJson, FileText } from 'lucide-react';
import type { DatapackFile } from '../types/cannon';

interface DatapackExplorerProps {
  files: DatapackFile[];
}

function renderMcfunctionLine(line: string, idx: number) {
  const trimmed = line.trim();
  if (trimmed.startsWith('#')) {
    return (
      <div key={idx} className="text-[#64748B] italic">
        {line}
      </div>
    );
  }
  if (!trimmed) {
    return <div key={idx}>&nbsp;</div>;
  }

  // Lightweight readable token highlight without raw HTML injection
  const match = line.match(/^([a-z_]+)(\s+.*)?$/);
  if (!match) {
    return (
      <div key={idx} className="text-[#1E293B]">
        {line}
      </div>
    );
  }

  const [, cmd, rest = ''] = match;
  return (
    <div key={idx}>
      <span className="text-[#991B1B] font-semibold">{cmd}</span>
      <span className="text-[#1E293B]">{rest}</span>
    </div>
  );
}

function renderJsonLine(line: string, idx: number) {
  const keyMatch = line.match(/^(\s*)"([^"]+)"(:)(.*)$/);
  if (keyMatch) {
    const [, indent, key, colon, value] = keyMatch;
    return (
      <div key={idx}>
        {indent}
        <span className="text-[#0F4C81] font-medium">&quot;{key}&quot;</span>
        <span className="text-[#64748B]">{colon}</span>
        <span className="text-[#166534]">{value}</span>
      </div>
    );
  }
  return (
    <div key={idx} className="text-[#334155]">
      {line}
    </div>
  );
}

export function DatapackExplorer({ files }: DatapackExplorerProps) {
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.path.endsWith('cannon_tick.mcfunction'))?.path ?? files[0]?.path ?? '',
  );
  const [copied, setCopied] = useState(false);

  // Keep selected path valid if namespace changes
  useEffect(() => {
    if (!files.some((f) => f.path === selectedPath)) {
      const next =
        files.find((f) => f.path.endsWith('cannon_tick.mcfunction')) ?? files[0];
      if (next) setSelectedPath(next.path);
    }
  }, [files, selectedPath]);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];
  if (!activeFile) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  const lines = activeFile.content.replace(/\n$/, '').split('\n');

  const getIcon = (lang: DatapackFile['language']) => {
    if (lang === 'json') return <FileJson className="w-3.5 h-3.5 shrink-0 text-[#0F4C81]" />;
    if (lang === 'mcfunction') return <FileCode className="w-3.5 h-3.5 shrink-0 text-[#991B1B]" />;
    return <FileText className="w-3.5 h-3.5 shrink-0 text-[#64748B]" />;
  };

  return (
    <div className="bg-white border border-[#E2E5EB] rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-[260px_1fr]">
      {/* File list */}
      <div className="border-b md:border-b-0 md:border-r border-[#ECEFF4] bg-[#FAFBFD] p-3">
        <div className="px-2 pb-2 text-[12px] font-semibold text-[#0F172A]">
          Package Contents ({files.length} files)
        </div>
        <div className="space-y-0.5 max-h-[420px] overflow-y-auto code-scroll">
          {files.map((file) => {
            const parts = file.path.split('/');
            const fileName = parts[parts.length - 1];
            const dir = parts.slice(0, -1).join('/');
            const isSelected = file.path === activeFile.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => {
                  setSelectedPath(file.path);
                  setCopied(false);
                }}
                className={`w-full flex items-start gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83226] ${
                  isSelected
                    ? 'bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E5EB]'
                    : 'text-[#475569] hover:bg-[#F1F5F9]'
                }`}
              >
                <span className="mt-0.5">{getIcon(file.language)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-[12px] font-medium truncate">
                    {fileName}
                  </span>
                  {dir && (
                    <span className="block font-mono text-[10px] text-[#94A3B8] truncate">
                      {dir}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Code viewport */}
      <div className="flex flex-col min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#ECEFF4]">
          <div className="min-w-0">
            <div className="font-mono text-[12px] font-semibold text-[#0F172A] truncate">
              {activeFile.path}
            </div>
            <div className="text-[12px] text-[#64748B] truncate">
              {activeFile.description}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#166534]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy File
              </>
            )}
          </button>
        </div>

        <div className="flex-1 overflow-auto max-h-[420px] p-4 bg-[#FCFDFE] code-scroll">
          <div className="flex font-mono text-[12px] leading-[1.65] tabular-nums">
            <div className="select-none pr-4 text-right text-[#CBD5E1] shrink-0">
              {lines.map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <pre className="m-0 flex-1 whitespace-pre">
              {lines.map((line, i) =>
                activeFile.language === 'mcfunction'
                  ? renderMcfunctionLine(line, i)
                  : activeFile.language === 'json'
                    ? renderJsonLine(line, i)
                    : (
                        <div key={i} className="text-[#334155]">
                          {line || ' '}
                        </div>
                      ),
              )}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
