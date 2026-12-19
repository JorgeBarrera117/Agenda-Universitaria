import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * ErrorBoundary - Componente de captura y recuperación de excepciones no controladas en React
 * 
 * Previene pantallas en blanco desiertas cuando un componente falla durante el renderizado,
 * mostrando una superficie Material Design 3 con opciones de recuperación para el estudiante.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Excepción capturada en árbol de componentes:', error, errorInfo);
    this.setState({ errorInfo });
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full min-h-[340px] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-[var(--color-md-card-bg)] border border-[var(--color-md-outline-variant)]/60 rounded-3xl p-6 sm:p-8 shadow-lg text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-md-warning-container)] text-[var(--color-md-on-warning-container)] flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 stroke-[2.2]" />
            </div>

            <div>
              <h3 className="text-lg sm:text-xl font-black text-[var(--color-md-on-surface)] tracking-tight">
                {this.props.fallbackTitle || 'Algo no salió como esperábamos'}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--color-md-on-surface-variant)] mt-1.5 leading-relaxed">
                Se produjo una excepción inesperada al renderizar esta sección. Tus datos locales en la agenda permanecen seguros.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3 rounded-2xl bg-[var(--color-md-surface-container-high)]/50 border border-[var(--color-md-outline-variant)]/40 text-left overflow-x-auto text-11px font-mono text-[var(--color-md-error)] max-h-32">
                <span className="font-bold">{this.state.error.name}: </span>
                {this.state.error.message}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-[var(--color-md-on-primary)] bg-[var(--color-md-primary)] hover:bg-[var(--color-md-primary-hover)] shadow-xs active:scale-95 transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 stroke-[2.5]" />
                <span>Reintentar acción</span>
              </button>

              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold text-[var(--color-md-on-surface-variant)] bg-[var(--color-md-surface-container-high)] hover:bg-[var(--color-md-primary-container)] active:scale-95 transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Recargar aplicación</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
