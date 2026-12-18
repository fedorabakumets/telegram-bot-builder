/** @fileoverview Карточка метаданных устройства с отображением только заполненных полей. */
import type { TelegramSessionDetails } from './account-session-types';
import { Button } from '@/components/ui/button';
import { CountryFlag } from './country-flag';

/**
 * Показывает устройство, приложение, местоположение и даты без секретов авторизации.
 * @param props - Метаданные одного сеанса
 * @returns Карточка устройства
 */
export function AccountSessionCard({ session, onTerminate, disabled }: {
  /** Сеанс Telegram. */ session: TelegramSessionDetails;
  /** Открывает подтверждение для другого устройства. */ onTerminate?: (session: TelegramSessionDetails) => void;
  /** Выполняется операция над сеансами. */ disabled?: boolean;
}) {
  const location = [session.country, session.region].filter(Boolean).join(', ');
  return <li className="space-y-1 rounded-lg border border-border p-3 text-xs">
    <div className="flex items-start justify-between gap-2">
      <span className="break-words font-medium">{session.device || session.app || 'Устройство'}</span>
      {session.current && <span className="shrink-0 text-emerald-500">Текущий</span>}
    </div>
    {(session.app || session.platform) && <p className="break-words text-muted-foreground">
      {[session.app, session.platform].filter(Boolean).join(' · ')}
    </p>}
    {location && <p className="flex items-center gap-1.5">
      <CountryFlag country={session.country} /><span className="min-w-0 break-words">{location}</span>
    </p>}
    {session.ip && <p className="break-all font-mono">IP: {session.ip}</p>}
    {session.lastActiveAt && <p className="text-muted-foreground">Последняя активность: <time dateTime={session.lastActiveAt}>
      {new Date(session.lastActiveAt).toLocaleString('ru-RU')}</time></p>}
    {session.createdAt && <p className="text-muted-foreground">Вход: <time dateTime={session.createdAt}>
      {new Date(session.createdAt).toLocaleString('ru-RU')}</time></p>}
    {!session.current && session.id && onTerminate && <Button type="button" size="sm" variant="outline"
      className="mt-1 text-destructive" disabled={disabled} onClick={() => onTerminate(session)}
      aria-label={'Завершить сеанс: ' + (session.device || session.app || 'Устройство')}>Завершить сеанс</Button>}
  </li>;
}
