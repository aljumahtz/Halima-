import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  declare props: Props;
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let msg = error.message || 'Something went wrong.';
    try {
      const parsed = JSON.parse(msg);
      if (parsed?.error) {
        msg = `${parsed.error}`;
      }
    } catch {
      // Keep original message
    }
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md w-full bg-white rounded-[2.5rem] p-10 shadow-xl border border-slate-100 text-center">
            <img src="/pwa-192x192.png" alt="Aljumahtz" className="w-16 h-16 rounded-2xl mx-auto mb-6 shadow-md" />
            <h2 className="text-2xl font-black text-slate-900 mb-3">Connection Interrupted</h2>
            <p className="text-sm text-slate-500 font-medium mb-8 leading-relaxed">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="w-full bg-indigo-700 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-indigo-800 transition-all"
            >
              Reload Marketplace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
