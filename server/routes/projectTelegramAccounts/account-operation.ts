/** @fileoverview Исключение одновременного подключения и удаления одной карточки в процессе авторизации. */
import type { Response } from 'express';

/** Ключи операций до фактического завершения, в том числе при закрытии вкладки. */
const pending = new Set<string>();

/**
 * Удерживает карточку до завершения операции Telegram независимо от состояния HTTP-соединения.
 * @param projectId - Проверенный проект.
 * @param accountId - Номер карточки.
 * @param res - Ответ на конкурирующий запрос.
 * @returns Функция освобождения или отсутствие захвата при конфликте.
 */
export function reserveAccountOperation(projectId: number, accountId: number, res: Response) {
  const key = `${projectId}:${accountId}`;
  if (pending.has(key)) {
    res.status(409).json({ ok: false, message: 'Дождитесь завершения текущей операции с аккаунтом.' });
    return;
  }
  pending.add(key);
  return () => { pending.delete(key); };
}
