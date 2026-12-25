/**
 * @fileoverview Доступные действия строки пользователя и подтверждение удаления.
 */
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { TableCell } from '@/components/ui/table';
import { Trash2 } from 'lucide-react';
import { UserBotData } from '@shared/schema';
import { useState } from 'react';
import type { DeleteUserTarget } from '../../hooks/mutations/user-deletion-scope';

/** Свойства действий пользователя. */
interface DesktopActionsCellProps {
  /** Размещает те же действия непосредственно в компактной карточке. */
  inCard?: boolean;
  /** Данные пользователя. */
  user: UserBotData;
  /** Индекс в списке. */
  index: number;
  /** Форматирование имени пользователя. */
  formatUserName: (user: UserBotData) => string;
  /** Мутация удаления пользователя. */
  deleteUserMutation: {
    /** Блокирует повторное подтверждение до получения ответа. */
    isPending: boolean;
    /** Выполняет удаление в подтверждённой области. */
    mutate: (target: DeleteUserTarget) => void;
  };
  /** Фильтр бота, установленный в заголовке таблицы. */
  tokenId?: number | null;
  /** Открытие диалоговой панели. */
  onOpenDialogPanel?: (user: UserBotData) => void;
  /** Открытие панели деталей пользователя. */
  onOpenUserDetailsPanel?: (user: UserBotData) => void;
  /** Переход на вкладку диалогов. */
  onNavigateToDialog?: (user: UserBotData) => void;
}

/**
 * Показывает действия с доступными подписями и защитой от повторного удаления.
 * @param props - Свойства действий пользователя.
 * @returns Ячейка действий и диалог подтверждения.
 */
export function DesktopActionsCell(props: DesktopActionsCellProps): React.JSX.Element {
  /** Карточка и таблица используют одинаковое подтверждение удаления. */
  const Container = props.inCard ? 'div' : TableCell;
  const { user, index, formatUserName, deleteUserMutation } = props;
  /** Имя в доступных подписях кнопок. */
  const userName = formatUserName(user);
  /** В сводной карточке не выбираем область автоматически по последней активности. */
  const [selection, setSelection] = useState('');
  const bots = user.botMemberships ?? [];
  const tokenId = props.tokenId ?? (selection === 'all' ? 'all' : bots.find(b => String(b.tokenId) === selection)?.tokenId);
  const bot = bots.find(b => b.tokenId === tokenId);
  const botName = bot?.username ? '@' + bot.username : bot?.name || `№${tokenId}`;
  const scope = tokenId === 'all' ? 'у всех ботов проекта' : `только у бота «${botName}»`;
  /** Общая блокировка удаления во время запроса. */
  const isDeleting = Boolean(deleteUserMutation.isPending);
  /** Спокойное оформление кнопок с заметным клавиатурным фокусом. */
  const actionClass = 'h-8 w-8 p-0 text-muted-foreground hover:bg-muted/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <Container className="users-actions-cell py-2 text-center">
      <div className="flex items-center justify-center gap-1">
        <AlertDialog key={`${user.projectId}:${user.userId}:${props.tokenId}`} onOpenChange={() => setSelection('')}>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="sm" disabled={isDeleting}
              className={`${actionClass} hover:text-destructive`}
              data-testid={`button-delete-user-${index}`} title="Удалить пользователя"
              aria-label={`Удалить пользователя: ${userName}`}
              onClick={(event) => event.stopPropagation()}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="users-portal border-border bg-background">
            <AlertDialogHeader>
              <AlertDialogTitle>Удалить пользователя «{userName}»?</AlertDialogTitle>
              <AlertDialogDescription>
                {tokenId == null ? 'Выберите, у каких ботов удалить данные пользователя.' :
                  `Карточка, переменные и переписка пользователя ${user.userId} будут удалены ${scope}. Это действие нельзя отменить.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {props.tokenId == null && <label className="grid gap-1 text-sm">
              Область удаления
              <select className="w-full min-w-0 rounded-md border bg-background p-2" value={selection}
                onChange={event => setSelection(event.target.value)} disabled={isDeleting}>
                <option value="" disabled>Выберите бота</option>
                {bots.map(b => <option key={b.tokenId} value={b.tokenId}>{b.username ? '@' + b.username : b.name} · №{b.tokenId}</option>)}
                <option value="all">Все боты проекта</option>
              </select>
            </label>}
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel disabled={isDeleting}>Отмена</AlertDialogCancel>
              <AlertDialogAction disabled={isDeleting || tokenId == null} aria-busy={isDeleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => { if (!isDeleting && tokenId != null) deleteUserMutation.mutate({ userId: user.userId, bot: tokenId }); }}>
                {isDeleting ? 'Удаление…' : tokenId === 'all' ? 'Удалить у всех ботов' : 'Удалить пользователя'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Container>
  );
}
