/** @fileoverview Просмотр и копирование отдельных полей подключения Telegram без общего кэша. */
import { useEffect, useRef, useState } from 'react';
import { Copy, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/queryClient';
import { AccountTdataExport } from './account-tdata-export';
import { AccountProxyCountry } from './account-proxy-country';
import { AccountProxyCheck } from './account-proxy-check';
import { AccountProxyLibrary } from './account-proxy-library';
import type { ProjectTelegramAccountProxy } from '@shared/project-telegram-accounts';

/** Названия соответствуют форме подключения. */
const fields = [['sessionString', 'Строка сессии'], ['apiId', 'API ID'], ['apiHash', 'API Hash'],
  ['proxyUsername', 'Логин прокси'], ['proxyPassword', 'Пароль прокси']] as const;
type Field = typeof fields[number][0];
interface VisibleField {
  /** Единственное открытое поле. */
  field: Field;
  /** Текст для показа и копирования. */
  value: string;
}

/**
 * Загружает значение по нажатию и скрывает при уходе со страницы.
 * @param props - Адрес карточки аккаунта
 * @returns Список полей подключения
 */
export function AccountConnectionFields({ url, proxy, onProxySelected, offline }: {
  /** Отключает сетевые проверки на время паузы. */ offline?: boolean;
  /** Обновляет карточку после выбора сохранённого сервера. */ onProxySelected?: () => void;
  /** Адрес выбранного аккаунта. */ url: string;
  /** Прокси, сохранённый для подключения аккаунта, без реквизитов доступа. */ proxy?: ProjectTelegramAccountProxy | null;
}) {
  const [visible, setVisible] = useState<VisibleField | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  /** Проверка теряет актуальность даже при смене только пароля. */
  const [revision, setRevision] = useState(0);
  const request = useRef<AbortController | null>(null);

  /** Отменяет незавершённое чтение и убирает текст с экрана. */
  function hide() {
    request.current?.abort();
    setVisible(null);
    setMessage('');
    setBusy(false);
  }
  useEffect(() => {
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', hide);
    return () => {
      request.current?.abort();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', hide);
    };
  }, []);
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(hide, 30_000);
    return () => window.clearTimeout(timer);
  }, [visible]);

  /**
   * Получает одно значение без сохранения в хранилище браузера.
   * @param field - Поле подключения
   * @param copy - Копировать без показа на экране
   */
  async function read(field: Field, copy: boolean) {
    const current = visible?.field === field ? visible.value : null;
    hide();
    if (current && !copy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const value = current ?? (await apiRequest('POST', url + '/reveal', { field }, { signal: controller.signal })).value;
      if (controller.signal.aborted) return;
      if (typeof value !== 'string') throw new Error();
      if (!value) { setMessage('Поле не указано'); return; }
      if (!copy) { setVisible({ field, value }); return; }
      try {
        await navigator.clipboard.writeText(value);
        if (!controller.signal.aborted) setMessage('Скопировано');
      } catch {
        if (!controller.signal.aborted) setMessage('Буфер обмена недоступен. Покажите поле и скопируйте вручную.');
      }
    } catch {
      if (!controller.signal.aborted) setMessage('Не удалось получить поле. Проверьте вход под владельцем аккаунта.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  /** Рисует единое поле с действиями просмотра и копирования. @param entry - Имя и подпись поля. @returns Строка настроек. */
  function renderField([field, label]: typeof fields[number]) {
    const shown = visible?.field === field;
    const action = (shown ? 'Скрыть ' : 'Показать ') + label;
    return <div key={field} className="min-w-0 p-2">
      <div className="flex items-center gap-1">
        <span className="mr-auto pl-1 text-sm">{label}</span>
        <Button type="button" size="icon" variant="ghost" className="size-8" disabled={busy}
          title={action} aria-label={action} aria-expanded={shown} onClick={() => read(field, false)}>
          {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </Button>
        <Button type="button" size="icon" variant="ghost" className="size-8" disabled={busy}
          title={'Копировать ' + label} aria-label={'Копировать ' + label} onClick={() => read(field, true)}>
          <Copy className="size-4" />
        </Button>
      </div>
      {shown && <div className="mt-1 max-h-28 min-w-0 select-all overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-2 font-mono text-xs text-foreground">{visible.value}</div>}
    </div>;
  }
  return <section aria-label="Данные подключения" className="min-w-0 space-y-4 [overflow-anchor:none]">
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">Данные подключения</h3>
      <div className="divide-y divide-border rounded-lg border border-border">
        {fields.slice(0, 3).map(renderField)}
        <AccountTdataExport url={url} />
      </div>
      <p className="text-xs text-muted-foreground">Строка сессии даёт доступ к аккаунту. Не передавайте её другим. Открытое поле скроется через 30 секунд.</p>
    </div>
    <section aria-label="Прокси подключения" className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="py-1.5 text-sm font-semibold">Прокси подключения</h3>
        {proxy && !offline && <AccountProxyCheck key={`${url}:${proxy.host}:${proxy.port}:${revision}`} url={url} />}
      </div>
      <AccountProxyLibrary key={url} url={url} offline={offline} onSelected={() => {
        hide();
        setRevision(previous => previous + 1);
        onProxySelected?.();
      }} />
      <div className="divide-y divide-border rounded-lg border border-border">
        {proxy ? <>
          {([['Протокол', proxy.type.toUpperCase()], ['Сервер прокси', proxy.host], ['Порт прокси', String(proxy.port)]]).map(([label, value]) => (
            <div key={label} className="flex min-h-12 items-center justify-between gap-4 px-3 py-2 text-sm">
              <span className="shrink-0">{label}</span>
              <span className="min-w-0 select-text break-all text-right font-mono text-xs text-muted-foreground">{value}</span>
            </div>
          ))}
          {!offline && <AccountProxyCountry url={url} host={proxy.host} />}
          {fields.slice(3).map(renderField)}
        </> : <p className="px-3 py-3 text-sm text-muted-foreground">Без прокси</p>}
      </div>
    </section>
    {message && <p role="status" className="text-xs">{message}</p>}
  </section>;
}
