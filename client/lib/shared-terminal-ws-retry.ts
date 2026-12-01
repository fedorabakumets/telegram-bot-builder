/** @fileoverview Экспоненциальная задержка общего WebSocket с рассинхронизацией повторных попыток. */

/**
 * Создаёт единственный таймер повторной попытки, сохраняющий задержку при новых подписках.
 * @returns Управление попытками и сбросом после устойчивого соединения.
 */
export function createSharedTerminalWsRetry() {
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    /** Есть ли уже ожидающая попытка, которую нельзя обходить новой подпиской. */
    get pending(): boolean { return timer !== null; },
    /**
     * Планирует ровно одну попытку с нижней границей задержки и случайным разбросом.
     * @param connect - Открытие нового соединения после истечения задержки.
     */
    schedule(connect: () => void): void {
      if (timer !== null) return;
      const ceiling = Math.min(3000 * 2 ** Math.min(attempt++, 4), 30_000);
      timer = setTimeout(() => { timer = null; connect(); }, ceiling * (0.5 + Math.random() * 0.5));
    },
    /** Отменяет ожидающую попытку без потери накопленной задержки. */
    cancel(): void {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
    /** Сбрасывает накопленную задержку после подтверждённо устойчивого подключения. */
    reset(): void { attempt = 0; },
  };
}
