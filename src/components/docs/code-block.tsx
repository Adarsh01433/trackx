'use client';

import { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { useDocs } from '@/components/docs/docs-context';

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  onTryIt?: () => void | Promise<void>;
  tryItLabel?: string;
}

export function CodeBlock({
  code,
  language = 'js',
  filename,
  onTryIt,
  tryItLabel = 'Try it',
}: CodeBlockProps) {
  const { codeTheme } = useDocs();
  const [copied, setCopied] = useState(false);
  const [running, setRunning] = useState(false);

  const lines = code.trimEnd().split('\n');
  const isLight = codeTheme === 'light';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleTry = async () => {
    if (!onTryIt) return;
    setRunning(true);
    try {
      await onTryIt();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div
      className={`my-4 overflow-hidden rounded-xl border transition-colors ${
        isLight ? 'border-zinc-300 bg-zinc-50 text-zinc-900' : 'border-zinc-800 bg-[#0b0b0f] text-zinc-100'
      }`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between border-b px-3.5 py-2 text-xs ${
          isLight ? 'border-zinc-200 bg-zinc-100 text-zinc-600' : 'border-zinc-800/80 bg-zinc-900/70 text-zinc-400'
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              isLight ? 'bg-zinc-200 text-zinc-700' : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {language}
          </span>
          {filename && <span className="font-mono text-[11px]">{filename}</span>}
        </div>

        <div className="flex items-center gap-1.5">
          {onTryIt && (
            <button
              type="button"
              onClick={handleTry}
              disabled={running}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                isLight
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-blue-500/15 text-blue-400 border border-blue-500/30 hover:bg-blue-500/25'
              }`}
            >
              <Play className="h-3 w-3" />
              {running ? 'Running...' : tryItLabel}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              isLight ? 'hover:bg-zinc-200 text-zinc-700' : 'hover:bg-zinc-800 text-zinc-300'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Code with line numbers */}
      <div className="overflow-x-auto p-3.5 font-mono text-xs leading-6">
        {lines.map((line, i) => (
          <div key={i} className="flex">
            <span
              className={`mr-4 w-7 shrink-0 select-none text-right ${
                isLight ? 'text-zinc-400' : 'text-zinc-600'
              }`}
            >
              {i + 1}
            </span>
            <span className="whitespace-pre">{line || ' '}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
