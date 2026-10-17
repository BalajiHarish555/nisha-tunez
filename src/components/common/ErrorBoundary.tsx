import React, { Component, ErrorInfo, ReactNode } from 'react';
import { STRINGS, Lang } from '../../i18n/strings';

function getLang(): Lang {
  try {
    const raw = localStorage.getItem('aura-settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.lang === 'en' || parsed?.lang === 'ta') return parsed.lang;
    }
  } catch {
    // fall through
  }
  return 'en';
}

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught React Error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      const t = (k: string) => STRINGS[getLang()]?.[k] || STRINGS.en[k] || k;
      return (
        <div className="min-h-screen bg-[#08090C] text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md w-full p-8 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xl space-y-4">
            <h1 className="text-2xl font-bold text-red-400">{t('error_title')}</h1>
            <p className="text-sm text-zinc-400">
              {t('error_body')}
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => this.setState({ hasError: false, error: undefined })}
                className="px-6 py-2.5 bg-white/10 border border-white/15 text-white font-semibold rounded-xl hover:bg-white/15 transition-all"
              >
                {t('error_retry')}
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-6 py-2.5 bg-primary text-black font-semibold rounded-xl hover:opacity-90 transition-opacity"
              >
                {t('error_reload')}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
