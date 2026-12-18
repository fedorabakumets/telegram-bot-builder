/** @fileoverview Явная загрузка профиля Telegram с отменой запроса при приостановке сессии. */
import { useLayoutEffect, useRef, useState } from 'react';
import { apiRequest } from '@/queryClient';
import type { LiveProfile } from './account-detail-types';

/**
 * Получает профиль только по действию владельца активной сессии.
 * @param url - Адрес аккаунта либо отсутствие доступа к Telegram.
 * @param onProfileLoaded - Запоминает актуальные сведения в рабочей области.
 * @returns Состояние запроса и обработчики панели.
 */
export function useAccountProfile(url: string | undefined, onProfileLoaded: (profile: LiveProfile) => void) {
  const request = useRef<AbortController | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  useLayoutEffect(() => {
    setProfileError('');
    setProfileLoading(false);
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [url]);

  /** Исключает повторную загрузку и не показывает запоздалый ответ. */
  async function fetchProfile() {
    if (!url || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setProfileLoading(true);
    setProfileError('');
    try {
      const current = await apiRequest('POST', url + '/profile', {}, { signal: controller.signal });
      if (!controller.signal.aborted) onProfileLoaded(current);
    } catch (error) {
      if (!controller.signal.aborted) setProfileError(error instanceof Error ? error.message : 'Не удалось получить профиль');
    } finally {
      if (request.current === controller) {
        request.current = null;
        setProfileLoading(false);
      }
    }
  }

  return { profileLoading, profileError, setProfileError, fetchProfile };
}
