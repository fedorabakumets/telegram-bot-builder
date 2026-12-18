/** @fileoverview Привязка ботов в карточке Telegram-аккаунта. */
import { useId } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import type { AccountDetailPanelProps } from './account-detail-types';

/**
 * Управляет выбором ботов и объясняет последствия переноса привязки.
 * @param props - Карточка, права и боты проекта.
 * @returns Список ботов с состоянием их привязки.
 */
export function AccountBotBindings({ account, bots, onToggleBot, liveAccount, canManage, busy }:
  Pick<AccountDetailPanelProps, 'account' | 'bots' | 'onToggleBot' | 'liveAccount' | 'canManage' | 'busy'>) {
  const fieldId = useId();
  const connected = account.status === 'connected';
  /** Сохраняем состав привязок на время паузы. */
  const bindingDisabled = !canManage || busy || (!!liveAccount && (!connected || liveAccount.paused));
  return (
    <fieldset className="min-w-0" disabled={bindingDisabled}>
      <legend className="mb-2 text-sm font-semibold">Привязанные боты</legend>
      {bots.length > 0 ? (
        <>
          <p className="mb-3 text-xs text-muted-foreground">{liveAccount?.paused ? 'Чтобы изменить привязки, возобновите сессию.'
            : liveAccount && !connected ? 'Сначала подключите Telegram-аккаунт.'
            : 'Выбор бота переносит сюда его привязку, если у него уже есть аккаунт.'}</p>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {bots.map((bot) => {
              const id = `${fieldId}-${bot.id}`;
              return (
                <li key={bot.id} className="flex items-center gap-2 px-3 py-2 focus-within:bg-muted/30 hover:bg-muted/30">
                  <Checkbox id={id} className="shrink-0" checked={account.botIds.includes(bot.id)} disabled={bindingDisabled || !!bot.pausedAccountName}
                    onCheckedChange={(checked) => onToggleBot(bot.id, checked === true)} />
                  <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
                    <span className="block truncate text-sm font-medium" title={bot.name}>{bot.name}</span>
                    {bot.pausedAccountName && !account.botIds.includes(bot.id) && <span className="block text-xs text-muted-foreground">
                      Для переноса возобновите сессию «{bot.pausedAccountName}».
                    </span>}
                    {bot.username && (
                      <span className="block truncate text-xs text-muted-foreground">
                        @{bot.username.replace(/^@/, '')}
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">В проекте пока нет доступных ботов.</p>
      )}
    </fieldset>
  );
}
