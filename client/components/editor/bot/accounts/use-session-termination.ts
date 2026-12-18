/** @fileoverview Явное подтверждение отзыва сеансов без повторной отправки и перехода между карточками. */
import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/queryClient';
import type { TelegramSessionDetails } from './account-session-types';

/** Подтверждаемая операция, привязанная к выбранной карточке. */
interface Target {
  /** Адрес выбранного аккаунта. */ url: string;
  /** Массовое завершение других авторизаций. */ all: boolean;
  /** Отдельный сеанс для завершения. */ session?: TelegramSessionDetails;
}

/**
 * Удерживает действие до подтверждения и перечитывает список только после ответа Telegram.
 * @param url - Адрес карточки
 * @param onSuccess - Обновление списка после успешного отзыва
 * @returns Состояние модального подтверждения и обработчики
 */
export function useSessionTermination(url: string, onSuccess: () => void | Promise<void>) {
  const [target, setTarget] = useState<Target | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const submitted = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    generation.current += 1;
    submitted.current = false; setPending(false); setTarget(null); setError('');
    return () => { generation.current += 1; };
  }, [url]);

  /** Открывает подтверждение только для другого устройства либо массовой операции. */
  function ask(session?: TelegramSessionDetails) {
    if (submitted.current || session?.current || session && !session.id) return;
    setError(''); setTarget({ url, all: !session, session });
  }
  /** Закрывает подтверждение до отправки запроса. */
  function cancel() { if (!submitted.current) { setTarget(null); setError(''); } }
  /** Отправляет единственный подтверждённый запрос без автоматических повторов. */
  async function confirm() {
    if (!target || target.url !== url || submitted.current) return;
    const revision = generation.current;
    submitted.current = true; setPending(true); setError('');
    try {
      const body = target.all ? { scope: 'all', confirm: true }
        : { scope: 'one', sessionId: target.session!.id, confirm: true };
      const result = await apiRequest('POST', url + '/authorizations/revoke', body);
      if (result?.success !== true) throw new Error('Сервер не подтвердил завершение. Обновите список перед повтором.');
      if (generation.current !== revision) return;
      setTarget(null);
      await onSuccess();
    } catch (reason) {
      if (generation.current === revision) setError(reason instanceof Error ? reason.message : 'Обновите список перед повтором.');
    } finally {
      if (generation.current === revision) { submitted.current = false; setPending(false); }
    }
  }
  return { target: target?.url === url ? target : null, pending, error, ask, cancel, confirm };
}
