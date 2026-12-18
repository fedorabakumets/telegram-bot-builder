/** @fileoverview Строка последнего IP сессии по данным Telegram в списке подключения. */
import { Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAccountConnectionIp } from './use-account-connection-ip';

/**
 * Показывает адрес существующего подключения и не запускает приостановленную сессию.
 * @param props - Адрес выбранной карточки аккаунта
 * @returns Строка IP с обновлением и временем проверки
 */
export function AccountConnectionIp({ url }: { /** Адрес карточки. */ url: string }) {
  const { info, loading, failed, refresh } = useAccountConnectionIp(url);
  const ip = info?.state === 'active' ? info.ip : null;
  const checkedAt = info?.checkedAt && Number.isFinite(Date.parse(info.checkedAt)) ? info.checkedAt : null;
  const message = loading && !info ? 'Определяем IP…'
    : failed ? 'Не удалось обновить IP'
      : info?.state === 'inactive' ? 'Подключение не активно'
        : null;
  if (!loading && !failed && info?.state === 'unavailable') return null;

  return <div className="p-2" aria-label="IP по данным Telegram">
    <div className="flex items-center gap-1">
      <span className="mr-auto pl-1 text-sm">IP по данным Telegram</span>
      <Button type="button" size="icon" variant="ghost" className="size-8" disabled={loading} onClick={refresh}
        title="Обновить IP" aria-label="Обновить IP" aria-busy={loading}>
        {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
      </Button>
    </div>
    <div className="space-y-1 px-1 pb-1 text-xs text-muted-foreground" aria-live="polite">
      {ip && <p className="break-all font-mono text-foreground">{failed ? 'Последний IP: ' : ''}{ip}</p>}
      {message && <p>{message}</p>}
      {ip && checkedAt && <p>Проверено <time dateTime={checkedAt}>{new Date(checkedAt).toLocaleString('ru-RU')}</time></p>}
    </div>
  </div>;
}
