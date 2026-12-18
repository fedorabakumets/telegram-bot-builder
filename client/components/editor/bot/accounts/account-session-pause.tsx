/** @fileoverview Обратимая приостановка работы Telegram-аккаунта без удаления данных. */
import { useId, useRef, useState } from 'react';
import { Loader2, Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/queryClient';

/** Действия для подтверждённой сессии. */
interface AccountSessionPauseProps {
  /** Адрес выбранной карточки. */ url: string;
  /** Сервер запретил подключение до возобновления. */ paused: boolean;
  /** У аккаунта есть привязанные боты. */ hasBots: boolean;
  /** Выполняется другое изменение карточки. */ busy?: boolean;
  /** Блокирует конкурирующие операции до обновления списка. */ onPending: (busy: boolean) => void;
  /** Обновляет список аккаунтов, сохраняя открытую панель. */ onSaved: () => void;
}

/**
 * Переключает паузу без очистки профиля, реквизитов и привязок.
 * @param props - Сохранённое состояние сессии и действия панели.
 * @returns Кнопка владельца с описанием последствий действия.
 */
export function AccountSessionPause({ url, paused, hasBots, busy, onPending, onSaved }: AccountSessionPauseProps) {
  const hint = useId();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const submitted = useRef(false);
  const Icon = pending ? Loader2 : paused ? Play : Pause;

  /** Применяет выбранное действие один раз и дожидается обновления карточки. */
  async function toggle() {
    if (submitted.current || busy) return;
    submitted.current = true;
    setError('');
    setPending(true);
    onPending(true);
    try {
      const result = await apiRequest('POST', url + (paused ? '/resume' : '/pause'), {});
      if (result?.success !== true) throw new Error('Сервер не подтвердил изменение состояния сессии.');
      await onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось изменить состояние сессии.');
    } finally {
      submitted.current = false;
      setPending(false);
      onPending(false);
    }
  }

  return <div className="space-y-2 border-t border-border pt-4">
    <Button type="button" className="w-full" variant={paused ? 'default' : 'outline'}
      aria-describedby={hint} disabled={busy || pending} onClick={() => void toggle()}>
      <Icon aria-hidden="true" className={pending ? 'animate-spin' : undefined} />
      {paused ? 'Возобновить сессию' : 'Приостановить сессию'}
    </Button>
    <p id={hint} className="text-xs text-muted-foreground">
      {paused ? 'После возобновления подключение к Telegram восстановится при запросе профиля или запуске бота.'
        : <>{hasBots && 'Сначала остановите привязанных ботов. '}На паузе соединение с Telegram закроется. Данные входа, прокси и привязки сохранятся.</>}
    </p>
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>;
}
