import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Страховка от падения отрисовки: вместо чёрного экрана показываем
 * сообщение и кнопку перезагрузки. Данные к этому моменту уже в localStorage.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('MoriaFarm: ошибка отрисовки', error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="crash-screen" role="alert">
        <span className="brand-rune crash-rune">ᛗ</span>
        <h1>Сцена не загрузилась</h1>
        <p>Произошла ошибка отрисовки. Прогресс сохранён в этом браузере.</p>
        <code>{error.message}</code>
        <div className="crash-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Перезагрузить
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => this.setState({ error: null })}
          >
            Попробовать снова
          </button>
        </div>
      </div>
    );
  }
}
