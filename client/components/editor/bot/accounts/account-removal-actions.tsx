/** @fileoverview Подтверждение удаления карточки Telegram из проекта. */
import { useLayoutEffect, useRef, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { apiRequest } from '@/queryClient';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

/** Сведения для подтверждения без доступа к реквизитам Telegram. */
interface AccountRemovalActionsProps {
  /** Путь карточки выбранного проекта. */
  url: string;
  /** Отображаемое имя для сверки перед подтверждением. */
  name: string;
  /** Число привязок, которые будут сняты. */
  botCount: number;
  /** Выполняется другое изменение карточки. */
  busy?: boolean;
  /** Закрывает настройки только после успешного запроса. */
  onClose: () => void;
  /** Перечитывает список аккаунтов проекта. */
  onSaved: () => void;
  /** Скрывает открытые реквизиты подключения перед подтверждением. */
  onHideFields?: () => void;
}

/**
 * Показывает последствия выбранного действия и блокирует повторную отправку.
 * @param props - Карточка и обработчики изменений проекта.
 * @returns Кнопка удаления и модальное подтверждение.
 */
export function AccountRemovalActions({
  url, name, botCount, busy, onClose, onSaved, onHideFields,
}: AccountRemovalActionsProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const submitted = useRef(false);
  const mounted = useRef(false);
  /** Поздний ответ по прежней карточке не должен закрыть новую. */
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  /** Открывает подтверждение удаления и сбрасывает прежнюю ошибку. */
  function ask() {
    onHideFields?.();
    setError('');
    setOpen(true);
  }

  /** Подтверждает ровно одну операцию для выбранного аккаунта. */
  async function confirm() {
    if (!open || submitted.current || busy) return;
    submitted.current = true;
    setPending(true);
    setError('');
    try {
      const result = await apiRequest('POST', `${url}/delete`, { confirm: true });
      if (result?.success !== true) throw new Error('Сервер не подтвердил изменение. Обновите список аккаунтов.');
    } catch (reason) {
      submitted.current = false;
      setPending(false);
      setError(reason instanceof Error ? reason.message : 'Не удалось изменить аккаунт. Попробуйте ещё раз.');
      return;
    }
    onSaved();
    if (mounted.current) {
      setOpen(false);
      onClose();
    }
  }

  return <section aria-label="Управление аккаунтом" className="space-y-2 border-t border-border pt-4">
    <Button type="button" variant="outline" disabled={busy || pending} onClick={ask}
      className="w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive">
      <Trash2 aria-hidden="true" />Удалить аккаунт
    </Button>
    <AlertDialog open={open} onOpenChange={open => { if (!open && !submitted.current) setOpen(false); }}>
      <AlertDialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg p-4 sm:p-6"
        onEscapeKeyDown={event => { if (pending) event.preventDefault(); }}>
        <AlertDialogHeader className="min-w-0 text-left">
          <AlertDialogTitle className="break-words">
            Удалить аккаунт из проекта?
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-2" asChild>
            <div>
              <p className="break-all font-medium text-foreground">{name}</p>
              <p>Карточка, сохранённые данные подключения и настройки прокси будут удалены без возможности восстановления.</p>
              {botCount > 0 && <p>Привязки к ботам будут сняты ({botCount}). Сами боты останутся в проекте.</p>}
              <p>Аккаунт Telegram и переписки сохранятся. Другие сеансы Telegram останутся активными.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="break-words text-sm text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Отмена</AlertDialogCancel>
          <Button type="button" disabled={busy || pending}
            variant="destructive" onClick={() => void confirm()}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {pending ? 'Выполняется…' : 'Удалить из проекта'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
