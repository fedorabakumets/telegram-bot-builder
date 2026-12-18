/** @fileoverview Чтение снимка IP активного подключения без хранения секретов и фонового опроса. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/queryClient';

/** Снимок подключения, полученный только от общего клиента Telegram. */
export interface AccountConnectionInfo {
  /** Состояние существующего подключения. */
  state: 'active' | 'inactive' | 'unavailable';
  /** Последний известный Telegram адрес либо отсутствие адреса. */
  ip: string | null;
  /** Время получения сведений Telegram в формате ISO. */
  checkedAt: string | null;
  /** Источник адреса, исключающий адрес браузера или настройки прокси. */
  source: 'telegram';
}

/** Результат запроса, привязанный к конкретной карточке. */
interface Observation {
  /** Адрес карточки, к которой относится результат. */
  url: string;
  /** Последний успешный снимок. */
  info: AccountConnectionInfo | null;
  /** Запрос ещё не завершён. */
  loading: boolean;
  /** Не удалось получить новый снимок. */
  failed: boolean;
}

/**
 * Загружает сведения один раз при открытии и по явному обновлению.
 * @param url - Адрес выбранной карточки
 * @returns Снимок подключения и действие обновления
 */
export function useAccountConnectionIp(url: string) {
  const [observation, setObservation] = useState<Observation>({ url, info: null, loading: true, failed: false });
  const request = useRef<AbortController | null>(null);

  /**
   * Получает снимок без открытия новой Telegram-сессии.
   * @param refresh - Запросить обновление существующего активного клиента
   */
  const load = useCallback(async (refresh = false) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setObservation(previous => ({ url, info: previous.url === url ? previous.info : null, loading: true, failed: false }));
    try {
      const info: AccountConnectionInfo = await apiRequest('POST', url + '/connection-info', refresh ? { refresh: true } : {},
        { signal: controller.signal });
      if (!info || info.source !== 'telegram' || !['active', 'inactive', 'unavailable'].includes(info.state)) throw new Error();
      if (!controller.signal.aborted) setObservation({ url, info, loading: false, failed: false });
    } catch {
      if (!controller.signal.aborted) setObservation(previous => ({ ...previous, loading: false, failed: true }));
    }
  }, [url]);

  useEffect(() => {
    void load();
    return () => { request.current?.abort(); };
  }, [load]);

  const current = observation.url === url ? observation : { info: null, loading: true, failed: false };
  return { ...current, refresh: () => void load(true) };
}
