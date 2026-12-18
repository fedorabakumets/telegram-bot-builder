/** @fileoverview Ручная проверка сохранённого прокси без сообщений и переподключения сессии. */
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/queryClient';

/**
 * Проверяет авторизацию на прокси и открытие TCP-туннеля к Telegram.
 * @param props - Адрес выбранного аккаунта.
 * @returns Действие проверки и её результат.
 */
export function AccountProxyCheck({ url }: { /** Адрес карточки аккаунта. */ url: string }) {
  const request = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ /** Описание результата. */ message: string;
    /** Успешна ли проверка. */ success: boolean; /** Время проверки. */ checkedAt?: string }>();
  useEffect(() => () => request.current?.abort(), [url]);
  /** Выполняет одну проверку по нажатию без автоматических повторов. */
  async function check() {
    if (request.current) return;
    const controller = new AbortController(); request.current = controller;
    setPending(true); setResult(undefined);
    try {
      const data = await apiRequest('POST', url + '/proxy/check-connection', {}, { signal: controller.signal });
      if (!controller.signal.aborted) setResult({ success: true, checkedAt: data.checkedAt,
        message: `Подключение работает · ${data.durationMs} мс` });
    } catch (error) {
      if (!controller.signal.aborted) setResult({ success: false,
        message: error instanceof Error ? error.message : 'Не удалось проверить прокси' });
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return <div className="space-y-2">
    <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void check()}
      title="Проверить авторизацию прокси и TCP-соединение с Telegram">
      {pending ? 'Проверяем…' : 'Проверить подключение'}
    </Button>
    {result && <p role={result.success ? 'status' : 'alert'} title={result.checkedAt ? 'Проверено: ' + new Date(result.checkedAt).toLocaleString('ru-RU') : undefined}
      className={result.success ? 'text-xs text-emerald-500' : 'text-xs text-destructive'}>{result.message}</p>}
  </div>;
}
