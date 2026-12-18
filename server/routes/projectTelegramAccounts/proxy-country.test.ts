/** @fileoverview Проверка кеша страны прокси и отсутствия секретов в запросе GeoIP. */
import { afterEach, expect, it, vi } from 'vitest';
import { lookupProxyCountry } from './proxy-country';
vi.mock('../../database/project-telegram-accounts-store', () => ({ getProjectTelegramAccount: vi.fn() }));
vi.mock('../../bots/project-telegram-accounts/proxy', () => ({ resolveProjectTelegramProxy: vi.fn() }));
afterEach(() => vi.unstubAllGlobals());

it('объединяет параллельные запросы и кеширует код страны', async () => {
  const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, country_code: 'NL' }) });
  vi.stubGlobal('fetch', fetcher);
  const results = await Promise.all([lookupProxyCountry('2.26.2.170'), lookupProxyCountry('2.26.2.170')]);
  expect(results[0]).toEqual({ countryCode: 'NL', source: 'geoip' });
  expect(fetcher).toHaveBeenCalledTimes(1);
  await lookupProxyCountry('2.26.2.170'); expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0][0]).toBe('https://ipwho.is/2.26.2.170?fields=success,country_code');
});

it('возвращает отсутствие страны при недоступности провайдера', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
  expect(await lookupProxyCountry('8.8.8.8')).toEqual({ countryCode: null, source: 'geoip' });
});
