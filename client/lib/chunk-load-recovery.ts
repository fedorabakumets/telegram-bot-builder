/** @fileoverview Однократное восстановление вкладки после замены файлов клиентской сборки. */

/** Ключ защиты от повторной автоматической перезагрузки в текущей вкладке. */
const RECOVERY_KEY = 'tbb:chunk-load-recovery';
/** Не позволяет разным ошибкам одной загрузки создать цикл обновлений. */
const RECOVERY_TIME_KEY = 'tbb:chunk-load-recovery-time';

/**
 * Отличает ошибку загрузки модуля от ошибки выполнения приложения.
 * @param error - Ошибка ленивого импорта или предварительной загрузки Vite.
 * @returns Признак недоступного файла клиентской сборки.
 */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk .+ failed|Unable to preload CSS/i.test(message);
}

/**
 * Обновляет документ один раз для получения актуальных ссылок на файлы сборки.
 * При недоступном хранилище оставляет пользователю ручное восстановление.
 * @param error - Ошибка загрузки модуля.
 * @returns Запланирована ли автоматическая перезагрузка.
 */
export function recoverChunkLoad(error: unknown): boolean {
  if (!isChunkLoadError(error)) return false;
  try {
    const signature = String(error instanceof Error ? error.message : error);
    if (sessionStorage.getItem(RECOVERY_KEY) === signature) return false;
    const previousTime = Number(sessionStorage.getItem(RECOVERY_TIME_KEY));
    if (previousTime && Date.now() - previousTime < 30_000) return false;
    sessionStorage.setItem(RECOVERY_KEY, signature);
    sessionStorage.setItem(RECOVERY_TIME_KEY, String(Date.now()));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

/**
 * Подключает восстановление предварительной загрузки до монтирования приложения.
 * @returns Функция отключения обработчика.
 */
export function installChunkLoadRecovery(): () => void {
  /** Перехватывает ошибку Vite только при успешном запуске восстановления. */
  const onPreloadError = (event: Event) => {
    const error = (event as Event & { payload?: unknown }).payload;
    if (recoverChunkLoad(error)) event.preventDefault();
  };
  window.addEventListener('vite:preloadError', onPreloadError);
  return () => window.removeEventListener('vite:preloadError', onPreloadError);
}
