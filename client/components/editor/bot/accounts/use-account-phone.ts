/** @fileoverview Чтение сохранённого полного телефона без подключения к Telegram. */
import { useEffect, useState } from 'react';
import { apiRequest } from '@/queryClient';

/** Читает номер из кеша текущей вкладки. @param key - Изолированный ключ аккаунта. @returns Номер либо отсутствие кеша. */
function readCached(key: string) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (value?.until > Date.now() && typeof value.phone === 'string' && /^\+\d{7,15}$/.test(value.phone)) return value.phone as string;
    sessionStorage.removeItem(key);
  } catch { /* Недоступное хранилище не мешает чтению с сервера. */ }
  return undefined;
}

/**
 * Показывает сохранённый номер сразу при открытии подтверждённого аккаунта.
 * @param url - Адрес карточки с правами личного владельца проекта.
 * @param enabled - Подтверждена ли сессия и разрешено ли чтение.
 * @param scope - Владелец, проект и аккаунт для изоляции кеша.
 * @returns Номер, отсутствие доступного номера или null во время первого чтения.
 */
export function useAccountPhone(url: string | undefined, enabled: boolean, scope?: string) {
  const key = `telegram-account-phone:${scope ?? url}`;
  const cached = enabled ? readCached(key) : undefined;
  const [result, setResult] = useState<{ /** Ключ результата. */ key: string; /** Полный телефон. */ phone?: string }>();
  useEffect(() => {
    if (!enabled) {
      try { sessionStorage.removeItem(key); } catch { /* Кеш может быть недоступен. */ }
      setResult(undefined); return;
    }
    if (!url || cached) return;
    const controller = new AbortController();
    apiRequest('POST', url + '/reveal', { field: 'phone' }, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted && typeof data?.value === 'string' && /^\+?\d{7,15}$/.test(data.value)) {
        const phone = '+' + data.value.replace(/^\+/, '');
        try { sessionStorage.setItem(key, JSON.stringify({ phone, until: Date.now() + 86400000 })); } catch { /* Номер остаётся в памяти. */ }
        setResult({ key, phone });
      } else if (!controller.signal.aborted) setResult({ key });
    }).catch(() => { if (!controller.signal.aborted) setResult({ key }); });
    return () => controller.abort();
  }, [url, enabled, key, cached]);
  if (!enabled || !url) return undefined;
  return cached ?? (result?.key === key ? result.phone : null);
}
