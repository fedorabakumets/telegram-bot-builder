/** @fileoverview Ручная проверка ограничений аккаунта с показом фактического ответа SpamBot. */
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/queryClient';

/** Подтверждённый ответ проверки выбранного аккаунта. */
export interface SpamCheckResult {
  /** Распознанное отсутствие ограничений либо ответ для просмотра. */ status: string;
  /** Текст официального бота. */ text: string;
  /** Время проверки. */ checkedAt: string;
}

/**
 * Запускает одну проверку по кнопке, без автоматического повтора и обращений при открытии.
 * @param props - Адрес выбранного аккаунта.
 * @returns Кнопка, результат и время проверки.
 */
export function AccountSpamCheck({ url, compact = false, onResult }: {
  /** Адрес карточки аккаунта. */ url: string;
  /** Компактное действие в шапке окна. */ compact?: boolean;
  /** Передаёт итог в постоянную строку статуса аккаунта. */ onResult?: (result?: SpamCheckResult) => void;
}) {
  const request = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SpamCheckResult>();
  /** Подробный ответ показывается временно; краткий статус остаётся у родителя. */
  useEffect(() => {
    if (!result) return;
    const timer = window.setTimeout(() => setResult(undefined), 10000);
    return () => window.clearTimeout(timer);
  }, [result]);
  useEffect(() => () => request.current?.abort(), [url]);
  /** Отправляет явную команду и показывает только результат для открытого окна. */
  async function check() {
    if (request.current) return;
    const controller = new AbortController(); request.current = controller;
    setPending(true); setError(''); setResult(undefined); onResult?.();
    try {
      const data = await apiRequest('POST', url + '/spam-check', {}, { signal: controller.signal });
      if (!controller.signal.aborted) { setResult(data); onResult?.(data); }
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Не удалось проверить аккаунт');
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return <section aria-label="Проверка спам-блока" className={compact ? 'min-w-0 space-y-1' : 'space-y-2'}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      {!compact && <h3 className="text-sm font-semibold">Спам-блок</h3>}
      <Button type="button" size="sm" variant="outline" className={compact ? 'h-7 px-2 text-xs' : undefined} disabled={pending} onClick={() => void check()}
        title="Отправить /start в @SpamBot и проверить ограничения аккаунта">
        {pending ? 'Проверяем…' : 'Проверить спам-блок'}
      </Button>
    </div>
    {!compact && <p className="text-xs text-muted-foreground">Отправит /start в @SpamBot от этого аккаунта и дождётся ответа.</p>}
    {result && <div role="status" className="max-h-28 space-y-2 overflow-y-auto rounded-lg border border-border p-3 text-xs">
      <p className={result.status === 'clear' ? 'font-medium text-emerald-500' : 'font-medium'}>
        {result.status === 'clear' ? 'Ограничений нет' : 'Ответ @SpamBot'}
      </p>
      <p className="whitespace-pre-wrap break-words">{result.text}</p>
      <p className="text-muted-foreground">Проверено: {new Date(result.checkedAt).toLocaleString('ru-RU')}</p>
    </div>}
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </section>;
}
