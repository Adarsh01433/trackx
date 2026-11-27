'use client';

import { useState } from 'react';
import { Check, Copy, FolderPlus, KeyRound, Trash2 } from 'lucide-react';
import { useProjects } from '@/components/project-provider';
import { TestConnectionButton } from '@/components/test-connection-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getDsn, maskApiKey } from '@/lib/utils';

export default function ProjectsPage() {
  const { projects, activeProject, setActiveProjectId, createProject, deleteProject } = useProjects();

  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);
    const res = await createProject(newName.trim());
    if (res.error) setError(res.error);
    else setNewName('');
    setCreating(false);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete project "${name}" and all its issues, logs, and heartbeats?`)) return;
    await deleteProject(id);
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Projects & SDK Setup</h1>
        <p className="text-xs text-zinc-400">
          Create unlimited projects. Each project has an isolated API Key, DSN, and telemetry stream.
        </p>
      </div>

      {/* Create Project Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderPlus className="h-4 w-4 text-zinc-400" />
            Create New Project
          </CardTitle>
          <CardDescription>e.g. AI Workout, SKN Explorer, My Expo App</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-wrap gap-3">
            <Input
              placeholder="Project name..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="max-w-sm"
              required
            />
            <Button type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Create Project'}
            </Button>
          </form>
          {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        </CardContent>
      </Card>

      {/* Projects List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {projects.map((proj) => {
          const isActive = activeProject?.id === proj.id;
          const dsn = getDsn(proj.api_key);
          const maskedKey = maskApiKey(proj.api_key);
          const maskedDsn = getDsn(maskedKey);
          const sdkCode = `import { initTrackX, setScreen, log, captureError, trackUIError } from './sdk/trackx';

// Auto-detects Web, Capacitor (Ionic), or React Native / Expo
initTrackX({
  apiKey: '${proj.api_key}',
  dsn: '${dsn}',
});`;
          const maskedSdkCode = `import { initTrackX, setScreen, log, captureError, trackUIError } from './sdk/trackx';

// Auto-detects Web, Capacitor (Ionic), or React Native / Expo
initTrackX({
  apiKey: '${maskedKey}',
  dsn: '${maskedDsn}',
});`;

          return (
            <Card key={proj.id} className={isActive ? 'border-zinc-500' : ''}>
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">{proj.name}</CardTitle>
                    {isActive && <Badge variant="success">Active</Badge>}
                    {!proj.tracking_enabled && <Badge variant="warning">Paused</Badge>}
                  </div>
                  <CardDescription className="mt-1">
                    Created {new Date(proj.created_at).toLocaleDateString()}
                  </CardDescription>
                </div>

                <div className="flex items-center gap-1.5">
                  <TestConnectionButton apiKey={proj.api_key} />
                  {!isActive && (
                    <Button size="sm" variant="outline" onClick={() => setActiveProjectId(proj.id)}>
                      Switch
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDelete(proj.id, proj.name)}
                    className="text-zinc-400 hover:text-red-400"
                    title="Delete project"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 text-xs">
                {/* Project ID */}
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>Project ID</span>
                    <button
                      onClick={() => copyText(`id-${proj.id}`, proj.id)}
                      className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                    >
                      {copiedField === `id-${proj.id}` ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      Copy
                    </button>
                  </div>
                  <p className="mt-1 truncate font-mono text-zinc-200">{proj.id}</p>
                </div>

                {/* API Key */}
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <KeyRound className="h-3 w-3" /> API Key
                    </span>
                    <button
                      onClick={() => copyText(`key-${proj.id}`, proj.api_key)}
                      className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                    >
                      {copiedField === `key-${proj.id}` ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      Copy
                    </button>
                  </div>
                  <p className="mt-1 truncate font-mono text-emerald-400">{maskedKey}</p>
                </div>

                {/* DSN */}
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>DSN</span>
                    <button
                      onClick={() => copyText(`dsn-${proj.id}`, dsn)}
                      className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                    >
                      {copiedField === `dsn-${proj.id}` ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      Copy
                    </button>
                  </div>
                  <p className="mt-1 truncate font-mono text-zinc-300">{maskedDsn}</p>
                </div>

                {/* React Native / Expo Setup */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-zinc-400">
                    <span>Universal SDK Setup (Web / Capacitor / React Native)</span>
                    <button
                      onClick={() => copyText(`sdk-${proj.id}`, sdkCode)}
                      className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                    >
                      {copiedField === `sdk-${proj.id}` ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      Copy Snippet
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-[#09090b] p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                    <code>{maskedSdkCode}</code>
                  </pre>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

