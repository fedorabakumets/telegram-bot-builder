/** @fileoverview Подтверждение завершения сеансов Telegram с пояснением повторного входа. */
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from '@/components/ui/alert-dialog';
import type { useSessionTermination } from './use-session-termination';

/**
 * Показывает конкретное устройство либо последствия завершения всех других сеансов.
 * @param props - Состояние подтверждения
 * @returns Модальное предупреждение без автоматического выполнения действия
 */
export function SessionTerminationDialog({ control }: {
  /** Состояние и обработчики подтверждения. */ control: ReturnType<typeof useSessionTermination>;
}) {
  const { target, pending, error, cancel, confirm } = control;
  return <AlertDialog open={target !== null} onOpenChange={open => { if (!open) cancel(); }}>
    <AlertDialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg p-4 sm:p-6"
      onEscapeKeyDown={event => { if (pending) event.preventDefault(); }}>
      <AlertDialogHeader>
        <AlertDialogTitle>{target?.all ? 'Завершить все другие сеансы?' : 'Завершить этот сеанс?'}</AlertDialogTitle>
        <AlertDialogDescription asChild><div className="space-y-2">
          {target?.session && <p className="break-words font-medium text-foreground">
            {[target.session.device, target.session.app, target.session.country].filter(Boolean).join(' · ')}
          </p>}
          {target?.session?.createdAt && <p>Вход: {new Date(target.session.createdAt).toLocaleString('ru-RU')}</p>}
          {target?.session?.lastActiveAt && <p>Последняя активность: {new Date(target.session.lastActiveAt).toLocaleString('ru-RU')}</p>}
          <p>{target?.all
            ? 'Telegram завершит все авторизации, кроме текущей. На других устройствах потребуется заново войти в аккаунт.'
            : 'На выбранном устройстве потребуется заново войти в Telegram.'}</p>
          <p>Текущий сеанс конструктора останется подключённым.</p>
        </div></AlertDialogDescription>
      </AlertDialogHeader>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>Отмена</AlertDialogCancel>
        <Button type="button" variant="destructive" disabled={pending} onClick={() => void confirm()}>
          {pending ? 'Завершаем…' : target?.all ? 'Завершить все, кроме текущего' : 'Завершить сеанс'}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
