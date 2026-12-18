/** @fileoverview Явное чтение сеансов Telegram с отменой и изоляцией карточек. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/queryClient';
import type { TelegramSessionsSnapshot } from './account-session-types';

/**
 * Читает список только по нажатию, не подключая неактивную сессию.
 * @param url - Адрес выбранной карточки
 * @returns Снимок, состояние запроса и действие обновления
 */
export function useAccountSessions(url: string) {
  const [value, setValue] = useState<{ /** Адрес результата. */ url: string;
    /** Последний снимок. */ data: TelegramSessionsSnapshot | null;
    /** Запрос выполняется. */ loading: boolean; /** Произошла ошибка. */ failed: boolean;
  }>({ url, data: null, loading: false, failed: false });
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => { request.current?.abort(); }, [url]);

  /** Обновляет список явным запросом с отбрасыванием запоздалого ответа. */
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setValue(previous => ({ url, data: previous.url === url ? previous.data : null, loading: true, failed: false }));
    try {
      const data: TelegramSessionsSnapshot = await apiRequest('POST', url + '/authorizations', { refresh: true },
        { signal: controller.signal });
      if (!data || data.source !== 'telegram' || !Array.isArray(data.sessions)) throw new Error();
      if (!controller.signal.aborted) setValue({ url, data, loading: false, failed: false });
    } catch {
      if (!controller.signal.aborted) setValue(previous => ({ ...previous, loading: false, failed: true }));
    }
  }, [url]);
  const current = value.url === url ? value : { data: null, loading: false, failed: false };
  /** Убирает потенциально устаревшие сеансы перед перечитыванием результата изменения. */
  const reload = async () => { setValue({ url, data: null, loading: false, failed: false }); await load(); };
  return { ...current, load, reload };
}
