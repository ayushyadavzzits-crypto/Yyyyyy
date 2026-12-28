import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error && parsed.operationType) {
        readable = `Database ${parsed.operationType} failed on ${parsed.path ?? 'workspace'}: ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error): void {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B141A] text-[#E9EDEF] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#111B21] border border-[#222E35] p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#F25C54]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-semibold">Something went wrong</h1>
            </div>
            <p className="text-sm text-[#8696A0] leading-relaxed break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-[#00A884] text-[#0B141A] font-semibold text-sm hover:bg-[#06cf9c] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Vortex SalesDesk
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
