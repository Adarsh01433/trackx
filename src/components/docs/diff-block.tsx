'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useDocs } from '@/components/docs/docs-context';

export interface DiffLine {
  type: 'context' | 'remove' | 'add';
  content: string;
}

export function DiffBlock({
  filename,
  lines,
  copyText,
}: {
  filename: string;
  lines: DiffLine[];
  copyText: string;
}) {
  const { codeTheme } = useDocs();
  const [copied, setCopied] = useState(false);
  const isLight = codeTheme === 'light';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(copyText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className={`my-4 overflow-hidden rounded-xl border ${
        isLight ? 'border-zinc-300 bg-zinc-50 text-zinc-900' : 'border-zinc-800 bg-[#0b0b0f] text-zinc-100'
      }`}
    >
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
            diff
          </span>
          <span className="font-mono text-[11px]">{filename}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
            isLight ? 'hover:bg-zinc-200 text-zinc-700' : 'hover:bg-zinc-800 text-zinc-300'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy After'}
        </button>
      </div>

      <div className="overflow-x-auto p-3 font-mono text-xs leading-6">
        {lines.map((line, idx) => (
          <div
            key={idx}
            className={`flex rounded px-2 ${
              line.type === 'remove'
                ? isLight
                  ? 'bg-red-100 text-red-800'
                  : 'bg-red-500/15 text-red-300'
                : line.type === 'add'
                  ? isLight
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-emerald-500/15 text-emerald-300'
                  : ''
            }`}
          >
            <span className="mr-3 w-4 shrink-0 select-none font-bold">
              {line.type === 'remove' ? '-' : line.type === 'add' ? '+' : ' '}
            </span>
            <span className="whitespace-pre">{line.content}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
