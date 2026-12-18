/** @fileoverview Перехватывает ошибки интерфейса и восстанавливает загрузку обновлённых модулей. */
import React from 'react';
import { Button } from '@/components/ui/button';
import { recoverChunkLoad } from '@/lib/chunk-load-recovery';

/** Свойства экрана ошибки, переданного вызывающим компонентом. */
interface FallbackProps {
  /** Исключение для обработки собственным экраном ошибки. */
  error: Error;
}

/** Свойства общей границы ошибок приложения. */
interface Props {
  /** Содержимое приложения, защищённое от необработанных ошибок. */
  children: React.ReactNode;
  /** Необязательный собственный экран ошибки. */
  fallback?: React.ComponentType<FallbackProps>;
}

/** Состояние после перехвата ошибки дочернего интерфейса. */
interface State {
  /** Исключение, из-за которого основной интерфейс недоступен. */
  error: Error | null;
  /** Началось ли автоматическое восстановление загружаемого модуля. */
  recovering: boolean;
}

/** Перехватывает ошибки рендера, ленивой загрузки и жизненного цикла приложения. */
class ErrorBoundary extends React.Component<Props, State> {
  /** Состояние до первого сбоя интерфейса. */
  state: State = { error: null, recovering: false };
  /** Не допускает повторной попытки восстановления в одном экземпляре границы. */
  private recoveryAttempted = false;

  /**
   * Заменяет упавшее дерево безопасным экраном.
   * @param error - Перехваченное исключение.
   * @returns Состояние для отображения ошибки.
   */
  static getDerivedStateFromError(error: Error): State {
    return { error, recovering: false };
  }

  /**
   * Запускает ограниченное восстановление после завершения рендера ошибки.
   * @param error - Перехваченное исключение.
   * @param errorInfo - Стек компонентов для диагностики разработчиком.
   */
  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Ошибка интерфейса перехвачена:', error, errorInfo);
    if (this.recoveryAttempted) return;
    this.recoveryAttempted = true;
    if (recoverChunkLoad(error)) this.setState({ recovering: true });
  }

  /**
   * Показывает приложение, состояние восстановления или понятный экран ошибки.
   * @returns Защищённое содержимое приложения.
   */
  render() {
    if (!this.state.error) return this.props.children;
    if (this.state.recovering) {
      return <main className="app-viewport flex items-center justify-center bg-background px-4">
        <p role="status" className="text-sm text-muted-foreground">Обновляем интерфейс…</p>
      </main>;
    }
    const FallbackComponent = this.props.fallback || DefaultFallback;
    return <FallbackComponent error={this.state.error} />;
  }
}

/**
 * Объясняет сбой без технических подробностей и позволяет обновить страницу.
 * @returns Доступный экран ошибки с ручным восстановлением.
 */
function DefaultFallback() {
  return (
    <main className="app-viewport flex items-center justify-center bg-background px-4">
      <div role="alert" className="max-w-md space-y-4 text-center">
        <h1 className="text-xl font-semibold text-foreground">Не удалось открыть интерфейс</h1>
        <p className="text-sm text-muted-foreground">Обновите страницу, чтобы продолжить работу.</p>
        <Button type="button" variant="outline" onClick={() => window.location.reload()}>
          Обновить страницу
        </Button>
      </div>
    </main>
  );
}

export default ErrorBoundary;
