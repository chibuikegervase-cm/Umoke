import { Component, ErrorInfo, ReactNode } from 'react';
import { deleteSaveSlot } from '../engine/storage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('PitchCrown ErrorBoundary caught error:', error, info);
  }

  private handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  private handleResetAutosave = async () => {
    try {
      await deleteSaveSlot('autosave');
    } catch {
      // ignore IndexedDB cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B0F14] text-slate-100 p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-[#121821] p-6 space-y-4 shadow-2xl">
            <h1 className="text-lg font-bold text-white">PitchCrown Recovery Mode</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              The simulator encountered an unexpected view error and paused safely without losing your manual save slots.
            </p>
            {this.state.message && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] font-mono text-red-300 break-words">
                {this.state.message}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                onClick={this.handleRecover}
                className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap"
              >
                Resume Session
              </button>
              <button
                onClick={this.handleResetAutosave}
                className="rounded-lg border border-slate-700 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 whitespace-nowrap"
              >
                Reset Autosave &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
