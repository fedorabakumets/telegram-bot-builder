/** @fileoverview Сохранённые прокси одного Telegram-аккаунта с явным выбором подключения. */
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Trash2 } from 'lucide-react';
import type { ProjectTelegramAccountProxy, ProjectTelegramAccountProxyInput } from '@shared/project-telegram-accounts';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/queryClient';
import { AccountProxyAddForm } from './account-proxy-add-form';

/** Публичные сведения о варианте подключения. */
interface SavedProxy extends ProjectTelegramAccountProxy {
  /** Идентификатор записи в списке аккаунта. */
  id: string;
  /** Используется ли этот прокси сейчас. */
  active: boolean;
}

/**
 * Читает список при раскрытии и обновляет его из ответов сервера без хранения паролей.
 * @param props - Адрес аккаунта и обработчик изменения активного прокси.
 * @returns Список, действия выбора и удаления, форма добавления.
 */
export function AccountProxyLibrary({ url, onSelected, offline }: {
  /** Приостановленная сессия исключает переключение с проверкой подключения. */ offline?: boolean;
  /** Адрес выбранного аккаунта. */ url: string;
  /** Обновляет параметры подключения после переключения. */ onSelected: () => void;
}) {
  const [items, setItems] = useState<SavedProxy[]>([]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), [url]);

  /**
   * Выполняет одно действие и принимает только актуальный ответ.
   * @param action - Операция со списком.
   * @param id - Сохранённый прокси для выбора или удаления.
   * @param proxy - Новые параметры только для добавления.
   * @returns Обещание завершения запроса, ошибку добавления показывает форма.
   */
  async function run(action: 'load' | 'add' | 'select' | 'delete', id?: string, proxy?: ProjectTelegramAccountProxyInput) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    const path = id ? '/' + encodeURIComponent(id) + (action === 'select' ? '/select' : '') : '';
    const method = action === 'load' ? 'GET' : action === 'delete' ? 'DELETE' : 'POST';
    try {
      const body = action === 'load' ? undefined : proxy ? { proxy } : {};
      const data = await apiRequest(method, url + '/proxies' + path, body, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!Array.isArray(data?.proxies)) throw new Error('Сервер не вернул список прокси');
      setItems(data.proxies);
      setRemoving(undefined);
      setAdding(false);
      setOpen(true);
      if (action === 'select') onSelected();
    } catch (reason) {
      if (controller.signal.aborted) return;
      if (action === 'add') throw reason;
      setError(reason instanceof Error ? reason.message : 'Не удалось обновить список прокси');
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return <div className="space-y-2" aria-busy={pending}>
    <div className="flex flex-wrap items-center justify-between gap-1">
      <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-1 text-xs"
        disabled={pending || adding} aria-expanded={open}
        onClick={() => { setRemoving(undefined); setError(''); if (open) setOpen(false); else void run('load'); }}>
        <ChevronDown className={open ? 'rotate-180' : ''} />Сохранённые прокси
      </Button>
      {!adding && <Button type="button" variant="outline" size="sm" className="h-8 gap-1 px-2 text-xs"
        disabled={pending} onClick={() => { setError(''); setRemoving(undefined); setAdding(true); }}>
        <Plus />Добавить прокси
      </Button>}
    </div>
    {adding && <AccountProxyAddForm onSave={proxy => run('add', undefined, proxy)} onCancel={() => setAdding(false)} />}
    {pending && !adding && <p role="status" className="text-xs text-muted-foreground">Обновляем список…</p>}
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    {open && !items.length && <p className="text-xs text-muted-foreground">Сохранённых прокси пока нет</p>}
    {open && items.length > 0 && <ul className="divide-y divide-border rounded-lg border border-border">
      {items.map(item => {
        const address = (item.host.includes(':') ? '[' + item.host + ']' : item.host) + ':' + item.port;
        /** Отличает подключения с разными реквизитами, не раскрывая логин и пароль. */
        const duplicate = items.some(other => other.id !== item.id && other.host === item.host
          && other.port === item.port && other.type === item.type);
        const suffix = duplicate ? ' · № ' + item.id.slice(0, 6) : '';
        return <li key={item.id} className="flex flex-wrap items-center gap-1 px-3 py-2 text-xs">
          <div className="min-w-0 flex-1 basis-24">
            <p className="break-all font-mono">{address}</p>
            <p className="text-muted-foreground">{item.type.toUpperCase()}{suffix}</p>
          </div>
          {item.active ? <span className="flex items-center gap-1 text-emerald-500"><Check className="size-4" />Выбран</span>
            : removing === item.id ? <>
              <Button type="button" variant="destructive" size="sm" className="h-8 px-2 text-xs" disabled={pending}
                onClick={() => void run('delete', item.id)}>Удалить</Button>
              <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" disabled={pending}
                onClick={() => setRemoving(undefined)}>Отмена</Button>
            </> : <>
              <Button type="button" variant="outline" size="sm" className="h-8 px-2 text-xs" disabled={pending || adding || offline}
                title={offline ? 'Для смены прокси возобновите сессию' : undefined}
                onClick={() => void run('select', item.id)}>Выбрать</Button>
              <Button type="button" variant="ghost" size="icon" className="size-8" disabled={pending || adding}
                aria-label={'Удалить прокси ' + address + suffix} onClick={() => setRemoving(item.id)}><Trash2 /></Button>
            </>}
        </li>;
      })}
    </ul>}
  </div>;
}
