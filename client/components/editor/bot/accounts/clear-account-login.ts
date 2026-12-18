/** @fileoverview Сброс незавершённых входов только для отключённой карточки. */

/**
 * Удаляет этап входа и ссылки на карточку из окна подключения и настроек ботов.
 * @param scope - Префикс владельца и проекта
 * @param url - Адрес карточки в API
 * @param id - Идентификатор отключённой карточки
 */
export function clearAccountLogin(scope: string, url: string, id: string): void {
  try {
    sessionStorage.removeItem('telegram-login-stage:' + url);
    const draft = 'userbot:' + scope.slice(0, -1);
    if (sessionStorage.getItem(draft) === id) {
      sessionStorage.removeItem(draft);
      sessionStorage.removeItem('telegram-login-stage:' + draft);
    }
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('telegram-login:' + scope) && sessionStorage.getItem(key) === id) {
        sessionStorage.removeItem(key);
      }
    }
  } catch {
    /** Ограничение браузерного хранилища не отменяет завершённое отключение. */
  }
}
