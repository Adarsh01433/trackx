'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { DateRangeOption, PlatformFilter, Project } from '@/types/trackx';

interface ProjectContextValue {
  projects: Project[];
  activeProject: Project | null;
  setActiveProjectId: (id: string) => void;
  dateRange: DateRangeOption;
  setDateRange: (range: DateRangeOption) => void;
  platformFilter: PlatformFilter;
  setPlatformFilter: (platform: PlatformFilter) => void;
  loading: boolean;
  refreshProjects: () => Promise<void>;
  createProject: (name: string) => Promise<{ project?: Project; error?: string }>;
  deleteProject: (id: string) => Promise<{ error?: string }>;
}

const ProjectContext = createContext<ProjectContextValue | undefined>(undefined);

const STORAGE_KEY = 'trackx_active_project_id';

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectIdState] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeOption>('7d');
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('all');
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const refreshProjects = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setProjects([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (!error && data) {
      setProjects(data as Project[]);
      const savedId = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      const validSaved = data.find((p) => p.id === savedId);
      if (validSaved) {
        setActiveProjectIdState(validSaved.id);
      } else if (data.length > 0) {
        setActiveProjectIdState(data[0].id);
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, data[0].id);
        }
      } else {
        setActiveProjectIdState(null);
      }
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  const setActiveProjectId = (id: string) => {
    setActiveProjectIdState(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, id);
    }
  };

  const createProject = async (name: string): Promise<{ project?: Project; error?: string }> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: 'Not authenticated' };

    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const apiKey = `trx_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;

    const { data, error } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        name: name.trim(),
        api_key: apiKey,
      })
      .select('*')
      .single();

    if (error || !data) {
      return { error: error?.message || 'Failed to create project' };
    }

    const newProj = data as Project;
    setProjects((prev) => [...prev, newProj]);
    setActiveProjectId(newProj.id);
    return { project: newProj };
  };

  const deleteProject = async (id: string): Promise<{ error?: string }> => {
    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) return { error: error.message };

    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activeProjectId === id) {
        const fallback = next[0]?.id || null;
        setActiveProjectIdState(fallback);
        if (typeof window !== 'undefined') {
          if (fallback) localStorage.setItem(STORAGE_KEY, fallback);
          else localStorage.removeItem(STORAGE_KEY);
        }
      }
      return next;
    });

    return {};
  };

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;

  return (
    <ProjectContext.Provider
      value={{
        projects,
        activeProject,
        setActiveProjectId,
        dateRange,
        setDateRange,
        platformFilter,
        setPlatformFilter,
        loading,
        refreshProjects,
        createProject,
        deleteProject,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProjects() {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error('useProjects must be used inside ProjectProvider');
  }
  return ctx;
}

