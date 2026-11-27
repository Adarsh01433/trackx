'use client';

import { useState } from 'react';
import { useDocs } from '@/components/docs/docs-context';
import { TestConnectionButton } from '@/components/test-connection-button';
import { Input } from '@/components/ui/input';
import { maskApiKey } from '@/lib/utils';

export function DocsTestConnection() {
  const { projects, selectedApiKey, setSelectedApiKey } = useDocs();
  const [manualKey, setManualKey] = useState('');

  const effectiveKey = manualKey.trim() || selectedApiKey;

  return (
    <div className="my-6 rounded-xl border border-zinc-800 bg-[#111114] p-4">
      <p className="text-xs font-semibold text-zinc-200">Test Connection for Your Project</p>
      <p className="mt-0.5 text-[11px] text-zinc-400">
        Sends a real test error, log, and heartbeat to your selected project and verifies the pipeline.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {projects.length > 0 ? (
          <select
            value={selectedApiKey}
            onChange={(e) => setSelectedApiKey(e.target.value)}
            className="h-8 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-100"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.api_key}>
                {p.name} ({maskApiKey(p.api_key)})
              </option>
            ))}
          </select>
        ) : (
          <Input
            value={manualKey}
            onChange={(e) => setManualKey(e.target.value)}
            placeholder="Paste project API Key (trx_... / tx_...)"
            className="h-8 max-w-xs font-mono text-xs"
          />
        )}
        <TestConnectionButton apiKey={effectiveKey} />
      </div>
    </div>
  );
}
