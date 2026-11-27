'use client';

import React, { useEffect } from 'react';
import { captureError, initTrackX } from './trackx-client';

interface ErrorBoundaryProps {
  children?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class TrackXErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected render error',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    try {
      captureError(error, {
        type: 'ui_error',
        stack: `${error?.stack || ''}\n\nComponent Stack:${errorInfo?.componentStack || ''}`,
        metadata: {
          uiIssueType: 'render_error',
          componentStack: errorInfo?.componentStack || '',
        },
      });
    } catch {
      // Never crash host app
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-red-500/30 bg-red-500/5 p-6 text-center">
          <h2 className="text-base font-semibold text-red-400">Something went wrong</h2>
          <p className="mt-1 max-w-md text-xs text-zinc-400">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="mt-4 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
          >
            Try again
          </button>
        </div>
      );
    }

    return this.props.children ?? null;
  }
}

export default function TrackXProvider({ children }: { children?: React.ReactNode }) {
  useEffect(() => {
    try {
      initTrackX({
        apiKey: process.env.NEXT_PUBLIC_TRACKX_API_KEY || '',
        apiUrl: process.env.NEXT_PUBLIC_TRACKX_API_URL || (typeof window !== 'undefined' ? window.location.origin : ''),
      });
    } catch {
      // Never crash host app
    }
  }, []);

  return <TrackXErrorBoundary>{children}</TrackXErrorBoundary>;
}
