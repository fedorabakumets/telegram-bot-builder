/** @fileoverview Управление сохранёнными переменными контакта в пределах одного бота. */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import type { UserBotData } from '@shared/schema';
import type { VariableToQuestionMap } from '../../types';
import { apiRequest } from '@/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ResponseCard } from './response-card';

/** Возвращает пользовательские ключи, исключая состояние диалога.
 * @param data - Содержимое записи пользователя.
 * @returns Пары ключей и значений.
 */
export function variableEntries(data: unknown) {
  return data && typeof data === 'object' && !Array.isArray(data)
    ? Object.entries(data).filter(([key]) => !['__fsm_state__', '__fsm_data__'].includes(key)) : [];
}

/** Показывает переменные выбранного бота и запрашивает подтверждение перед удалением.
 * @param props - Пользователь и подписи полей.
 * @returns Панель управления переменными.
 */
export function VariableList({ user, questions }: {
  /** Запись пользователя. */ user: UserBotData;
  /** Вопросы сценария. */ questions: VariableToQuestionMap;
}) {
  const bots = user.botMemberships ?? [];
  const [selected, select] = useState<number>();
  const bot = bots.length === 1 ? bots[0] : bots.find(b => b.tokenId === selected);
  const entries = variableEntries(bot ? bot.userData : user.userData);
  const [target, setTarget] = useState<{
    /** Выбранный бот. */ tokenId: number;
    /** Подпись выбранного бота. */ label: string;
    /** Все переменные при отсутствии ключа. */ key?: string;
  }>();
  const { toast } = useToast();
  const client = useQueryClient();
  const remove = useMutation({
    mutationFn: async () => {
      if (!target || !user.projectId) throw new Error('Выберите бота');
      const body = target.key === undefined ? { all: true } : { key: target.key };
      return apiRequest('DELETE', `/api/projects/${user.projectId}/users/${user.userId}/variables`,
        { tokenId: target.tokenId, ...body });
    },
    onSuccess: async result => {
      setTarget(undefined);
      toast({ title: target?.key === undefined ? 'Переменные удалены' : 'Переменная удалена',
        description: result.invalidated === false
          ? 'В базе данные удалены. Очистку памяти и снимка бота подтвердить не удалось.'
          : result.notified ? undefined : 'Бот получит команду очистки при загрузке сохранённого состояния.' });
      await client.invalidateQueries({ predicate: q => q.queryKey[1] === user.projectId ||
        String(q.queryKey[0]).startsWith(`/api/projects/${user.projectId}/`) });
    },
  });
  /** Запоминает область удаления до подтверждения.
   * @param key - Имя одной переменной или все переменные.
   */
  function confirmRemoval(key?: string) {
    if (!bot) return;
    remove.reset();
    setTarget({ tokenId: bot.tokenId, label: bot.username ? '@' + bot.username : bot.name, key });
  }
  const enabled = !!bot && !!user.projectId && !remove.isPending;
  return <>
    <div className="shrink-0 space-y-2 border-b px-6 py-3">
      {bots.length > 1 && <select aria-label="Бот для удаления переменных" className="w-full rounded-md border bg-background p-2 text-sm"
        value={bot?.tokenId ?? ''} onChange={e => select(Number(e.target.value))}>
        <option value="">Все боты · для удаления выберите бота</option>
        {bots.map(b => <option key={b.tokenId} value={b.tokenId}>{b.username ? '@' + b.username : b.name}</option>)}
      </select>}
      <Button type="button" size="sm" variant="outline" className="text-destructive" disabled={!enabled || !entries.length}
        onClick={() => confirmRemoval()}><Trash2 className="mr-2 size-4" />Удалить все переменные</Button>
    </div>
    <div className="users-variables-values min-h-0 flex-1 overflow-y-auto p-6">
      {!entries.length && <p>Нет переменных</p>}
      {entries.map(([key, value]) => <ResponseCard key={key} keyName={key} value={value}
        variableToQuestionMap={questions} getPhotoUrlFromMessages={() => null}
        action={<Button type="button" variant="ghost" size="icon" className="size-8 hover:text-destructive"
          disabled={!enabled} aria-label={`Удалить переменную ${key}`} title="Удалить переменную"
          onClick={() => confirmRemoval(key)}><Trash2 className="size-4" /></Button>} />)}
    </div>
    <Dialog open={!!target} onOpenChange={open => { if (!open && !remove.isPending) setTarget(undefined); }}>
      <DialogContent className="users-portal sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="break-all">{target?.key === undefined ? 'Удалить все переменные?' : `Удалить «${target.key}»?`}</DialogTitle>
          <DialogDescription>Пользователь {user.userId} · {target?.label}. Карточка и переписка сохранятся.
            Отменить удаление нельзя. Бот может заново заполнить данные профиля Telegram.</DialogDescription>
        </DialogHeader>
        {remove.isError && <p role="alert">Не удалось удалить переменные. Обновите список и повторите попытку.</p>}
        <DialogFooter>
          <Button variant="outline" disabled={remove.isPending} onClick={() => setTarget(undefined)}>Отмена</Button>
          <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
            {remove.isPending ? 'Удаление…' : 'Удалить'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
