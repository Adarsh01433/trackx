import { DocsProvider } from '@/components/docs/docs-context';
import { DocsShell } from '@/components/docs/docs-shell';

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <DocsProvider>
      <DocsShell>{children}</DocsShell>
    </DocsProvider>
  );
}
