/** @fileoverview Собирает холст и настройки выбранного Telegram-аккаунта проекта. */
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { useMediaQuery } from '@/components/editor/properties/hooks/use-media-query';
import { BotAccountsCanvas } from './BotAccountsCanvas';
import { AccountDetailPanel, type LiveProfile } from './account-detail-panel';
import { AccountMigrationPreview } from './account-migration-preview';
import { ResizableAccountPanel } from './resizable-account-panel';
import { useAccountWindows } from './use-account-windows';
import { clearAccountLogin } from './clear-account-login';
import { readAccountAvatar, saveAccountAvatar } from './account-avatar-cache';
import type { useProjectTelegramAccounts } from './use-project-telegram-accounts';
import type { MockTelegramAccount } from './mock-account-types';

/** Данные и действия рабочей области аккаунтов. */
interface BotAccountsWorkspaceProps {
  /** Модель аккаунтов выбранного проекта. */
  model: ReturnType<typeof useProjectTelegramAccounts>;
  /** Рисует аккаунты на общем холсте ботов. */
  renderCanvas?: (cards: MockTelegramAccount[]) => ReactNode;
}

/**
 * Открывает настройки аккаунта рядом с холстом или в панели на узком экране.
 * @param props - Модель экрана.
 * @returns Холст аккаунтов и его панель настроек.
 */
export function BotAccountsWorkspace({ model, renderCanvas }: BotAccountsWorkspaceProps) {
  const compact = useMediaQuery('(max-width: 767px)');
  const account = model.selectedAccount;
  /** Полный профиль доступен в памяти после явного запроса пользователя. */
  const [profiles, setProfiles] = useState<Record<string, LiveProfile>>({});
  const scope = `${model.actorId}:${model.projectId}:`;
  const windows = useAccountWindows(scope, account?.id);
  const connectedIds = model.accounts.filter(card => card.status === 'connected').map(card => card.id).join(',');
  const { path, demo, canManage } = model;
  /** Отбрасываем старые фотографии и телефоны при смене проекта или отключении в другой вкладке. */
  useEffect(() => {
    const current = new Set(connectedIds.split(',').map(id => scope + id));
    model.accounts.filter(card => card.status !== 'connected').forEach(card => saveAccountAvatar(scope + card.id, null));
    setProfiles(previous => Object.fromEntries(Object.entries(previous)
      .filter(([key]) => !demo && canManage && current.has(key))));
  }, [demo, canManage, connectedIds, scope]);
  /** Открытие холста использует данные БД и не восстанавливает приостановленное соединение Telegram. */
  const cards = model.accounts.map(card => {
    const profile = profiles[scope + card.id];
    if (model.demo || !canManage) return card;
    if (card.status !== 'connected') return card;
    const cachedAvatar = readAccountAvatar(scope + card.id);
    if (!profile) return { ...card, avatarUrl: cachedAvatar || card.avatarUrl };
    return {
      ...card,
      name: [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim() || card.name,
      maskedPhone: profile.phone || card.maskedPhone,
      avatarUrl: profile.avatar ? `data:image/jpeg;base64,${profile.avatar}` : cachedAvatar,
      telegramUsername: profile.username,
      telegramId: profile.id,
    };
  }).sort((a, b) => Number(b.status === 'connected') - Number(a.status === 'connected'));
  /** Возвращает пользователя к холсту. */
  const close = () => model.selectAccount(null);
  /** Строит независимую панель указанного аккаунта. @param account - Карточка открытого окна. @returns Настройки аккаунта. */
  const renderDetails = (account: MockTelegramAccount) => (
    <AccountDetailPanel key={scope + account.id} account={cards.find(card => card.id === account.id) || account} bots={model.bots} compact={compact}
      liveAccount={model.liveAccounts?.find(item => String(item.id) === account.id) ?? (model.selectedLiveAccount?.id === Number(account.id) ? model.selectedLiveAccount : null)} canManage={model.canManage} busy={model.busy} url={`${model.path}/${account.id}`}
      profile={!demo && canManage && account.status === 'connected' ? profiles[scope + account.id] : undefined} phoneScope={scope + account.id}
      onRemoved={() => {
        clearAccountLogin(scope, `${path}/${account.id}`, account.id);
        saveAccountAvatar(scope + account.id, null);
        setProfiles(previous => {
          const next = { ...previous };
          delete next[scope + account.id];
          return next;
        });
      }}
      onProfileLoaded={profile => {
        saveAccountAvatar(scope + account.id, profile.avatar);
        setProfiles(previous => ({ ...previous, [scope + account.id]: profile }));
      }}
      onSaved={model.refreshAccounts}
      onClose={() => { windows.close(account.id); if (model.selectedAccount?.id === account.id) close(); }}
      onToggleBot={botId => model.toggleBot(account.id, botId)}
      onSessionImport={kind => model.importSession(account.id, kind)}
      onProxyChange={proxy => model.updateProxy(account.id, proxy)} />
  );

  if (!renderCanvas && (model.pending || model.error || (!model.demo && !model.projectId))) {
    return (
      <div className="grid h-full place-content-center gap-3 p-4 text-center text-sm text-muted-foreground">
        <p role={model.error ? 'alert' : 'status'}>{model.error ? 'Не удалось загрузить аккаунты проекта'
          : model.projectId ? 'Загрузка аккаунтов…' : 'Выберите проект'}</p>
        {model.error && <Button variant="outline" onClick={() => void model.refreshAccounts()}>Повторить</Button>}
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-0 overflow-hidden">
      <div className="min-w-0 flex-1">
        {!renderCanvas && !model.demo && model.canManage && model.actorId != null && <div className="absolute left-3 top-3 z-10">
          <AccountMigrationPreview key={`${model.path}:${model.actorId}`} path={model.path} actorId={model.actorId}
            onChanged={() => void model.refreshAccounts()} />
        </div>}
        {renderCanvas ? renderCanvas(cards) : <BotAccountsCanvas accounts={cards} bots={model.bots}
          selectedAccountId={account?.id ?? null} onSelectAccount={model.selectAccount}
          onImport={model.canManage && !model.busy ? model.createAccount : undefined} />}
      </div>
      {!compact && windows.ids.map((id, order) => {
        const opened = cards.find(card => card.id === id);
        return opened && <ResizableAccountPanel key={scope + id} order={order} onFocus={() => windows.focus(id)}>
          {renderDetails(opened)}
        </ResizableAccountPanel>;
      })}
      {compact && (
        <Sheet open={!!account} onOpenChange={open => { if (!open) close(); }}>
          <SheetContent side="bottom" hideClose className="h-[min(85dvh,48rem)] gap-0 p-0">
            {account && renderDetails(account)}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
