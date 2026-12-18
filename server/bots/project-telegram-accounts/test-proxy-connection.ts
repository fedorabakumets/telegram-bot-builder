/** @fileoverview Проверка авторизации прокси и TCP-туннеля к Telegram без открытия пользовательской сессии. */
import { request } from 'node:http';
import { SocksClient } from 'socks';
import type { ProjectTelegramAccountProxyInput } from '@shared/project-telegram-accounts';
import { resolveProjectTelegramProxy } from './proxy';

/**
 * Проверяет HTTP CONNECT либо SOCKS5 только к фиксированному серверу Telegram.
 * @param input - Сохранённые реквизиты прокси.
 * @returns Время открытия туннеля в миллисекундах.
 */
export async function testProxyConnection(input: ProjectTelegramAccountProxyInput): Promise<number> {
  const started = Date.now();
  const proxy = await resolveProjectTelegramProxy(input);
  if (proxy.type === 'socks5') {
    const result = await SocksClient.createConnection({ command: 'connect', timeout: 8000,
      proxy: { host: proxy.host, port: proxy.port, type: 5, userId: proxy.username, password: proxy.password },
      destination: { host: '149.154.167.51', port: 443 },
    });
    result.socket.destroy();
  } else {
    await new Promise<void>((resolve, reject) => {
      const target = '149.154.167.51:443';
      const headers: Record<string, string> = { Host: target };
      if (proxy.username || proxy.password) headers['Proxy-Authorization'] = 'Basic ' + Buffer.from(`${proxy.username ?? ''}:${proxy.password ?? ''}`).toString('base64');
      const req = request({ host: proxy.host, port: proxy.port, method: 'CONNECT', path: target, headers,
        signal: AbortSignal.timeout(8000) });
      req.once('error', reject);
      req.once('connect', (response, socket) => {
        socket.destroy();
        if (response.statusCode === 200) resolve();
        else reject(new Error('Прокси отказал в создании туннеля'));
      });
      req.once('response', response => { response.destroy(); req.destroy(); reject(new Error('Ожидался HTTP CONNECT')); });
      req.end();
    });
  }
  return Date.now() - started;
}
