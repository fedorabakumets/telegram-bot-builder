/** @fileoverview Добавление прокси в список аккаунта без смены подключения. */
import { useState, type FormEvent } from 'react';
import type { ProjectTelegramAccountProxyInput } from '@shared/project-telegram-accounts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** Действия формы нового прокси. */
interface AccountProxyAddFormProps {
  /** Сохраняет параметры в списке аккаунта. */
  onSave: (proxy: ProjectTelegramAccountProxyInput) => Promise<void>;
  /** Закрывает форму без сохранения. */
  onCancel: () => void;
}

/**
 * Показывает параметры нового прокси в карточке аккаунта.
 * @param props - Обработчики сохранения и отмены.
 * @returns Форма с необязательными учётными данными.
 */
export function AccountProxyAddForm({ onSave, onCancel }: AccountProxyAddFormProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  /**
   * Передаёт параметры на сохранение и очищает поля после успешного ответа.
   * @param event - Событие отправки формы.
   * @returns Завершение обработки запроса.
   */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setPending(true);
    setError('');
    try {
      await onSave({
        type: values.get('type') === 'http' ? 'http' : 'socks5',
        host: String(values.get('host') ?? '').trim(),
        port: Number(values.get('port')),
        username: String(values.get('username') ?? '') || undefined,
        password: String(values.get('password') ?? '') || undefined,
      });
      form.reset();
    } catch (reason) {
      setError(reason instanceof Error && reason.message || 'Не удалось сохранить прокси.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form aria-label="Новый прокси" autoComplete="off" onSubmit={submit} className="rounded-lg border border-border p-3">
      <fieldset disabled={pending} className="min-w-0 space-y-2">
        <label className="block space-y-1 text-xs">Протокол прокси
          <select name="type" className="h-9 w-full rounded-md border bg-background px-2 text-sm">
            <option value="socks5">SOCKS5</option><option value="http">HTTP</option>
          </select>
        </label>
        <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2">
          <label className="min-w-0 space-y-1 text-xs">Сервер прокси
            <Input required name="host" maxLength={253} placeholder="proxy.example.com" spellCheck={false} />
          </label>
          <label className="space-y-1 text-xs">Порт прокси
            <Input required name="port" type="number" min={1} max={65535} placeholder="1080" />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0 space-y-1 text-xs">Логин прокси
            <Input name="username" maxLength={255} spellCheck={false} />
          </label>
          <label className="min-w-0 space-y-1 text-xs">Пароль прокси
            <Input name="password" maxLength={255} type="password" autoComplete="new-password" />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">Сохранение не изменит текущее подключение.</p>
        {error && <p role="alert" className="break-words text-xs text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" type="submit">{pending ? 'Сохранение…' : 'Сохранить'}</Button>
          <Button size="sm" type="button" variant="outline" onClick={onCancel}>Отмена</Button>
        </div>
      </fieldset>
    </form>
  );
}
