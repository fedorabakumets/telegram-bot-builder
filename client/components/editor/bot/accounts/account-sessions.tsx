/** @fileoverview Просмотр текущего сеанса и других устройств Telegram по явному запросу. */
import { Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAccountSessions } from './use-account-sessions';
import { AccountSessionCard } from './account-session-card';
import { useSessionTermination } from './use-session-termination';
import { SessionTerminationDialog } from './session-termination-dialog';

/**
 * Показывает сеансы владельцу и предлагает подтверждение перед завершением других авторизаций.
 * @param props - Адрес выбранной карточки аккаунта
 * @returns Блок просмотра сеансов
 */
export function AccountSessions({ url }: { /** Адрес карточки. */ url: string }) {
  const { data, loading, failed, load, reload } = useAccountSessions(url);
  const termination = useSessionTermination(url, reload);
  const current = data?.sessions.filter(session => session.current) ?? [];
  const others = data?.sessions.filter(session => !session.current) ?? [];
  return <section aria-label="Сеансы Telegram" className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">Сеансы Telegram{data?.state === 'active' ? ` · ${data.total}` : ''}</h3>
      <Button type="button" size="sm" variant="outline" disabled={loading || termination.pending} onClick={() => void load()}>
        {loading ? <Loader2 className="mr-1 size-3 animate-spin" /> : data ? <RefreshCw className="mr-1 size-3" /> : null}
        {loading ? 'Загрузка…' : data ? 'Обновить сеансы' : 'Показать сеансы'}
      </Button>
    </div>
    {data?.state === 'active' && data.total > current.length && <Button type="button" size="sm" variant="outline"
      className="w-full text-destructive" disabled={loading || termination.pending} onClick={() => termination.ask()}>
      Завершить все, кроме текущего
    </Button>}
    {failed && <p role="alert" className="text-xs text-destructive">Не удалось загрузить сеансы. Попробуйте ещё раз.</p>}
    {data?.state === 'inactive' && <p className="text-xs text-muted-foreground">Подключение не активно. Список появится после подключения аккаунта к Telegram.</p>}
    {data?.state === 'unavailable' && <p className="text-xs text-muted-foreground">Список сеансов сейчас недоступен.</p>}
    {data?.state === 'active' && <>
      {current.length > 0 && <ul aria-label="Текущий сеанс" className="space-y-2">
        {current.map((session, index) => <AccountSessionCard key={index} session={session} />)}
      </ul>}
      {others.length > 0 && <details className="rounded-lg border border-border p-2">
        <summary className="cursor-pointer text-xs">Другие устройства ({others.length})</summary>
        <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto" aria-label="Другие сеансы">
          {others.map((session, index) => <AccountSessionCard key={session.id || index} session={session}
            disabled={loading || termination.pending} onTerminate={termination.ask} />)}
        </ul>
      </details>}
      {data.total === 0 && <p className="text-xs text-muted-foreground">Нет доступных сведений о сеансах.</p>}
      {data.total > data.sessions.length && <p className="text-xs text-muted-foreground">Показано {data.sessions.length} из {data.total} сеансов.</p>}
    </>}
    {!data && <p className="text-xs text-muted-foreground">Устройства, приложения, местоположение и последняя активность по данным Telegram.</p>}
    <SessionTerminationDialog control={termination} />
  </section>;
}
