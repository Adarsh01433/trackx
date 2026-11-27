import { ProjectProvider } from '@/components/project-provider';
import { AppShell } from '@/components/app-shell';

export default function ProtectedAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProjectProvider>
      <AppShell>{children}</AppShell>
    </ProjectProvider>
  );
}

