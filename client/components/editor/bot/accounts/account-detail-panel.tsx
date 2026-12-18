/** @fileoverview Панель настроек Telegram-аккаунта проекта. */
import { useId, useState } from 'react';
import { useAccountProfile } from './use-account-profile';
import { AccountSessionPause } from './account-session-pause';
import { Check, UserRound, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { AccountBotBindings } from './account-bot-bindings';
import { SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/utils/utils';
import { AccountMockProxy } from './account-mock-proxy';
import { AccountSessionImport } from './account-session-import';
import { AccountProfileDetails } from './account-profile-details';
import { AccountConnectionFields } from './account-connection-fields';
import { AccountSessions } from './account-sessions';
import { AccountRemovalActions } from './account-removal-actions';
import { AccountLiveProxy } from './account-live-proxy';
import { AccountLiveSession } from './account-live-session';
import type { AccountDetailPanelProps } from './account-detail-types';
import { useAccountPhone } from './use-account-phone';
import { AccountPhone } from './account-phone';
import { AccountSpamCheck } from './account-spam-check';
export type { LiveProfile } from './account-detail-types';
/**
 * Показывает фотографию аккаунта, привязки ботов, сессию и прокси.
 * @param props - Аккаунт и его доступные действия.
 * @returns Содержимое боковой или нижней панели.
 */
export function AccountDetailPanel({
  account, bots, onToggleBot, onSessionImport, onProxyChange, onClose, compact,
  liveAccount, canManage = !liveAccount, busy, url, onSaved, onRemoved, profile, onProfileLoaded, phoneScope,
}: AccountDetailPanelProps) {
  const headingId = useId();
  const connected = account.status === 'connected';
  const savedPhone = useAccountPhone(url, !!liveAccount && connected && canManage, phoneScope);
  /** Пауза запрещает подключения, оставляя доступ к локальным данным карточки. */
  const paused = !!liveAccount?.paused;
  const [pauseBusy, setPauseBusy] = useState(false);
  const offline = paused || pauseBusy;
  const activeUrl = liveAccount && connected && canManage && !offline ? url : undefined;
  const { profileLoading, profileError, setProfileError, fetchProfile } = useAccountProfile(activeUrl, onProfileLoaded);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [proxyBusy, setProxyBusy] = useState(false);
  /** Смена ключа закрывает показанные секреты и отменяет их чтение. */
  const [fieldsRevision, setFieldsRevision] = useState(0);
  const [spamStatus, setSpamStatus] = useState<{ /** Ключ аккаунта и подключения. */ key: string; /** Отсутствие ограничений. */ clear: boolean; /** Время проверки. */ checkedAt: string }>();
  const phone = profile?.phone || savedPhone || (savedPhone === null ? '\u00a0' : account.maskedPhone || 'Номер не указан');
  const profileName = profile ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') : liveAccount?.telegramName;
  const heading = profileName?.trim() || account.name;
  const username = profile ? profile.username : liveAccount?.telegramUsername;
  const telegramId = profile?.id ?? liveAccount?.telegramUserId;

  return (
    <section className="flex h-full min-h-0 flex-1 flex-col" aria-labelledby={compact ? undefined : headingId}>
      <header className="flex shrink-0 items-start gap-2 border-b border-border px-3 py-2">
        <Avatar className="mt-0.5 size-9 shrink-0 rounded-lg border border-border">
          <AvatarImage src={profile?.avatar ? `data:image/jpeg;base64,${profile.avatar}` : account.avatarUrl} alt="" className="object-cover" />
          <AvatarFallback className="rounded-lg text-muted-foreground">
            <UserRound className="size-4" aria-hidden="true" />
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          {compact
            ? <SheetTitle className="truncate text-left text-sm" title={heading}>{heading}</SheetTitle>
            : <h2 id={headingId} className="truncate text-sm font-semibold" title={heading}>{heading}</h2>}
          {/** При смене номера сбрасываем подсказку о копировании. */}
          {compact
            ? <SheetDescription className="truncate text-left text-xs"><AccountPhone key={phone} phone={phone} /></SheetDescription>
            : <p className="truncate text-xs text-muted-foreground"><AccountPhone key={phone} phone={phone} /></p>}
          {activeUrl && (
            <div className="mt-1.5 flex flex-wrap items-start gap-1.5"><Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={profileLoading} aria-label={profileLoading ? 'Загружаем профиль…' : profile ? 'Обновить профиль' : 'Показать профиль Telegram'}
              onClick={() => void fetchProfile()}>
              {profileLoading ? 'Загружаем…' : 'Профиль Telegram'}
            </Button>
              <AccountSpamCheck key={'spam:' + activeUrl + ':' + fieldsRevision} url={activeUrl} compact onResult={result => setSpamStatus(result ? { key: activeUrl + ':' + fieldsRevision, clear: result.status === 'clear', checkedAt: result.checkedAt } : undefined)} />
            </div>)}
          {profileError && <p role="alert" className="mt-1 text-xs text-destructive">{profileError}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span role="status" className={cn('flex items-center gap-1.5', paused ? 'text-amber-700 dark:text-amber-400' : connected ? 'text-emerald-500' : 'text-muted-foreground')}>
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              {paused ? 'Сессия на паузе' : liveAccount ? connected ? 'Сессия подтверждена' : liveAccount.sessionKind ? 'Ожидает проверки' : 'Без сессии'
                : connected ? 'Подключён' : 'Отключён'}
            </span>
            {connected && canManage && spamStatus?.key === url + ':' + fieldsRevision && <span title={'Проверено: ' + new Date(spamStatus.checkedAt).toLocaleString('ru-RU')} className={cn('inline-flex items-center gap-1.5', spamStatus.clear ? 'text-emerald-500' : 'text-muted-foreground')}>{spamStatus.clear && <Check className="size-3.5 shrink-0" aria-hidden="true" />}{spamStatus.clear ? 'Ограничений нет' : 'Статус не распознан'}</span>}
            {!liveAccount && <span className="text-muted-foreground">Демонстрационный режим</span>}
          </div>
        </div>
        <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0"
          onClick={onClose} aria-label="Закрыть настройки аккаунта" title="Закрыть настройки аккаунта">
          <X className="size-4" aria-hidden="true" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4">
        {liveAccount ? (username || telegramId) && (
          <section aria-label="Данные аккаунта" className="space-y-2">
            <h3 className="text-sm font-semibold">Данные аккаунта</h3>
            <div className="rounded-lg border border-border p-3 text-sm">
              {username && <p className="break-words text-muted-foreground">@{username.replace(/^@/, '')}</p>}
              {telegramId && <p className="break-all text-muted-foreground">Telegram ID <span className="select-all">{telegramId}</span></p>}
            </div>
          </section>
        ) : <AccountProfileDetails account={account} />}
        {/** После выбора прокси обновляем данные аккаунта без закрытия карточки. */}
        {liveAccount && connected && canManage && url && <AccountConnectionFields key={url + ':' + fieldsRevision} url={url} offline={offline} proxy={liveAccount.proxy} onProxySelected={() => { setProfileError(''); onSaved?.(); }} />}
        {activeUrl && <AccountSessions key={'sessions:' + activeUrl + ':' + fieldsRevision} url={activeUrl} />}
        <AccountBotBindings account={account} bots={bots} onToggleBot={onToggleBot}
          liveAccount={liveAccount} canManage={canManage} busy={busy || pauseBusy} />
        {liveAccount ? canManage && url && onSaved && (
          connected ? (
            <AccountSessionPause key={'pause:' + url} url={url} paused={paused} hasBots={liveAccount.botIds.length > 0}
              busy={busy || profileLoading} onPending={setPauseBusy} onSaved={onSaved} />
          ) : (
            <>
              {!liveAccount.sessionKind && <AccountLiveProxy account={liveAccount} url={url} onSaved={onSaved} onPending={setProxyBusy} />}
              {liveAccount.sessionKind === 'legacy' ? (
                <p className="text-sm text-muted-foreground">
                  {connected ? 'Используется сохранённая сессия Telegram.'
                    : 'Сессия сохранена. Проверка доступна после подтверждения закрытия прежнего подключения Telethon.'}
                </p>
              ) : <AccountLiveSession url={url} onSaved={onSaved} pendingVerification={!!liveAccount.sessionKind} onPending={setSessionBusy} />}
            </>
          )
        ) : (
          <>
            <AccountSessionImport key={`session-${account.id}`} currentMethod={account.sessionKind ?? undefined} onImport={onSessionImport} />
            <AccountMockProxy key={`proxy-${account.id}`} proxy={account.proxy} onChange={onProxyChange} />
          </>
        )}
        {liveAccount && canManage && url && onSaved && (
          <AccountRemovalActions key={url} url={url} name={heading}
            botCount={liveAccount.botIds.length} busy={busy || pauseBusy || profileLoading || sessionBusy || proxyBusy}
            onHideFields={() => setFieldsRevision(previous => previous + 1)}
            onSaved={() => { onRemoved?.(); onSaved(); }} onClose={onClose} />
        )}
      </div>
    </section>
  );
}
