/** @fileoverview Строка приблизительной страны прокси по публичной базе GeoIP. */
import { useEffect, useState } from 'react';
import { apiRequest } from '@/queryClient';
import { CountryFlag } from './country-flag';

/**
 * Загружает страну сохранённого прокси без подключения к Telegram.
 * @param props - Адрес и параметры выбранного прокси.
 * @returns Строка в таблице параметров прокси.
 */
export function AccountProxyCountry({ url, host }: {
  /** Адрес карточки аккаунта. */ url: string;
  /** Сервер для сброса результата при смене прокси. */ host: string;
}) {
  const [value, setValue] = useState<{ /** Ключ результата. */ key: string; /** Код страны. */ code: string | null }>();
  const key = `${url}:${host}`;
  useEffect(() => {
    const controller = new AbortController();
    apiRequest('GET', url + '/proxy-country', undefined, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setValue({ key, code: typeof data?.countryCode === 'string' && /^[A-Z]{2}$/.test(data.countryCode) ? data.countryCode : null });
    }).catch(() => { if (!controller.signal.aborted) setValue({ key, code: null }); });
    return () => controller.abort();
  }, [key, url]);
  const current = value?.key === key ? value : undefined;
  let country = current ? 'Не определена' : 'Определяем…';
  if (current?.code) {
    try { country = new Intl.DisplayNames(['ru'], { type: 'region' }).of(current.code) || current.code; }
    catch { country = current.code; }
  }
  return <div className="flex min-h-12 items-center justify-between gap-4 px-3 py-2 text-sm" title="Приблизительная страна сервера по GeoIP">
    <span className="shrink-0">Страна прокси</span>
    <span className="flex items-center gap-1.5 text-right text-xs text-muted-foreground">
      {current?.code && <CountryFlag country={current.code} />}
      <span>{country}</span>
    </span>
  </div>;
}
