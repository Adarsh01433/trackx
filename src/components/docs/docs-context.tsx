'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Project } from '@/types/trackx';

interface DocsContextValue {
  codeTheme: 'dark' | 'light';
  toggleCodeTheme: () => void;
  projects: Project[];
  selectedApiKey: string;
  setSelectedApiKey: (key: string) => void;
}

const DocsContext = createContext<DocsContextValue | undefined>(undefined);

export function DocsProvider({ children }: { children: React.ReactNode }) {
  const [codeTheme, setCodeTheme] = useState<'dark' | 'light'>('dark');
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedApiKey, setSelectedApiKey] = useState('');

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      supabase
        .from('projects')
        .select('*')
        .eq('user_id', data.user.id)
        .order('created_at', { ascending: true })
        .then(({ data: projs }) => {
          if (projs && projs.length > 0) {
            setProjects(projs as Project[]);
            setSelectedApiKey(projs[0].api_key);
          }
        });
    });
  }, []);

  const toggleCodeTheme = () => setCodeTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <DocsContext.Provider
      value={{
        codeTheme,
        toggleCodeTheme,
        projects,
        selectedApiKey,
        setSelectedApiKey,
      }}
    >
      {children}
    </DocsContext.Provider>
  );
}

export function useDocs() {
  const ctx = useContext(DocsContext);
  if (!ctx) {
    throw new Error('useDocs must be used within DocsProvider');
  }
  return ctx;
}
