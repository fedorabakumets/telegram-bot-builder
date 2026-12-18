/** @fileoverview Определение страны публичного IP сохранённого прокси без передачи реквизитов. */
import type { Request, Response } from 'express';
import { getProjectTelegramAccount } from '../../database/project-telegram-accounts-store';
import { resolveProjectTelegramProxy } from '../../bots/project-telegram-accounts/proxy';

/** Результат GeoIP, который не подтверждает фактический исходящий адрес соединения. */
interface Country {
  /** Код страны либо отсутствие результата. */ countryCode: string | null;
  /** Источник приблизительной геолокации. */ source: 'geoip';
}
const cache = new Map<string, { /** Срок хранения. */ until: number; /** Результат. */ value: Country }>();
const pending = new Map<string, Promise<Country>>();

/**
 * Получает страну проверенного публичного IP с ограниченным кешем и объединением запросов.
 * @param ip - Адрес сохранённого прокси после проверки DNS.
 * @returns Приблизительная страна адреса.
 */
export async function lookupProxyCountry(ip: string): Promise<Country> {
  const saved = cache.get(ip);
  if (saved && saved.until > Date.now()) return saved.value;
  const active = pending.get(ip);
  if (active) return active;
  /** Выполняет один ограниченный запрос, отправляя провайдеру только публичный IP. */
  const request = async (): Promise<Country> => {
    let countryCode: string | null = null;
    try {
      const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country_code`,
        { signal: AbortSignal.timeout(4000), redirect: 'error' });
      if (response.ok) {
        const data = await response.json();
        if (data.success === true && typeof data.country_code === 'string' && /^[A-Z]{2}$/.test(data.country_code)) countryCode = data.country_code;
      }
    } catch { /* Недоступность GeoIP не мешает использовать прокси. */ }
    const value: Country = { countryCode, source: 'geoip' };
    if (cache.size >= 256) cache.delete(cache.keys().next().value!);
    cache.set(ip, { until: Date.now() + (countryCode ? 86400000 : 300000), value });
    return value;
  };
  const task = request(); pending.set(ip, task);
  try { return await task; } finally { pending.delete(ip); }
}

/**
 * Читает адрес только из доступной карточки; произвольные адреса клиента не принимаются.
 * @param req - Запрос после проверки доступа к проекту.
 * @param res - Страна сохранённого прокси без логина и пароля.
 */
export async function readProxyCountry(req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'private, no-store');
  try {
    const account = await getProjectTelegramAccount(Number(req.params.projectId), Number(req.params.accountId));
    if (!account) { res.status(404).json({ message: 'Аккаунт не найден' }); return; }
    if (!account.proxy) { res.json({ countryCode: null, source: 'geoip' }); return; }
    const proxy = await resolveProjectTelegramProxy(account.proxy);
    res.json(await lookupProxyCountry(proxy.host));
  } catch { res.json({ countryCode: null, source: 'geoip' }); }
}
