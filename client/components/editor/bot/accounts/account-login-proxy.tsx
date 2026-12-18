/** @fileoverview Настройка прокси перед запросом кода или импортом сессии Telegram. */
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { apiRequest } from '@/queryClient';
import type { ProjectTelegramAccountProxy } from '@shared/project-telegram-accounts';

/** Публичный вариант без логина и пароля. */
interface Option extends Pick<ProjectTelegramAccountProxy, 'host' | 'port' | 'type'> {
  /** Ключ проекта или карточки. */ id: string;
}

/**
 * Читает параметры ручного ввода.
 * @param values - Поля текущей формы.
 * @returns Параметры для сохранения.
 */
function manualProxy(values: FormData) {
  return {
    type: values.get('loginProxyType'), host: String(values.get('loginProxyHost') || '').trim(),
    port: Number(values.get('loginProxyPort')), username: values.get('loginProxyUsername') || undefined,
    password: values.get('loginProxyPassword') || undefined,
  };
}

/**
 * Показывает необязательные параметры прокси для начала входа.
 * @param props - Адрес списка аккаунтов проекта.
 * @returns Поля внутри общей формы авторизации.
 */
export function AccountLoginProxy({ projectPath }: {
  /** Базовый путь проекта. */ projectPath: string;
}) {
  const [enabled, setEnabled] = useState(false);
  const [items, setItems] = useState<Option[]>([]);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const catalog = projectPath + '/proxy-catalog';
  /**
   * Обновляет каталог независимо от создания аккаунта.
   * @param action - Операция с каталогом.
   * @param form - Форма ручного ввода.
   */
  async function update(action: 'load' | 'save' | 'delete', form?: HTMLFormElement | null) {
    setBusy(true);
    setMessage('');
    try {
      let next = '';
      if (action === 'save' && form) {
        const result = await apiRequest('POST', catalog, { proxy: manualProxy(new FormData(form)) });
        next = result.id;
      } else if (action === 'delete') {
        await apiRequest('DELETE', catalog + '/' + selected.split(':')[1], {});
        setSelected('');
      }
      const { proxies } = await apiRequest('GET', catalog);
      setItems(proxies);
      setSelected(next);
      if (!proxies.length) setMessage('Сохранённых прокси пока нет');
      else if (next) setMessage('Прокси сохранён в проекте');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось обновить прокси');
    } finally { setBusy(false); }
  }
  return <fieldset className="space-y-2 rounded-md border border-border p-3">
    <label className="flex items-center gap-2 text-sm">
      <input name="loginProxy" type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />
      Использовать прокси для входа
    </label>
    {enabled && <>
      <button type="button" className="text-xs text-primary underline" disabled={busy}
        onClick={() => void update('load')}>{busy ? 'Обновление…' : 'Выбрать сохранённый прокси'}</button>
      {message && <p role="status" className="text-xs">{message}</p>}
      {!!items.length && <label className="block text-xs">Прокси проекта
        <select name="catalogProxy" value={selected} className="mt-1 h-9 w-full rounded-md border bg-background px-2"
          onChange={event => { setSelected(event.target.value); setMessage(''); }}>
          <option value="">Ввести вручную</option>
          {items.map(item => <option key={item.id} value={item.id}>
            {item.type.toUpperCase()} · {item.host}:{item.port} · {item.id.startsWith('project:') ? 'Проект №' : 'Аккаунт №'}
            {item.id.split(':')[1]} {item.id.split(':')[2]?.slice(0, 6)}
          </option>)}
        </select>
      </label>}
      {selected.startsWith('project:') && <button type="button" disabled={busy} className="text-xs text-destructive"
        onClick={() => { if (window.confirm('Удалить прокси из проекта? Подключённые аккаунты сохранят свои настройки.')) void update('delete'); }}>
        Удалить из проекта</button>}
      {!selected && <>
      <label className="block space-y-1 text-xs">Протокол прокси
        <select name="loginProxyType" className="h-9 w-full rounded-md border bg-background px-2 text-sm">
          <option value="socks5">SOCKS5</option><option value="http">HTTP</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0 space-y-1 text-xs">Сервер прокси<Input name="loginProxyHost" required maxLength={253} /></label>
        <label className="min-w-0 space-y-1 text-xs">Порт прокси<Input name="loginProxyPort" type="number" min="1" max="65535" required /></label>
        <label className="min-w-0 space-y-1 text-xs">Логин прокси<Input name="loginProxyUsername" maxLength={255} /></label>
        <label className="min-w-0 space-y-1 text-xs">Пароль прокси<Input name="loginProxyPassword" type="password" maxLength={255} /></label>
      </div>
      <button type="button" className="text-xs text-primary underline" disabled={busy}
        onClick={event => void update('save', event.currentTarget.form)}>Сохранить в проекте без аккаунта</button>
      </>}
      <p className="text-xs text-muted-foreground">При входе настройки прокси скопируются в аккаунт.</p>
    </>}
  </fieldset>;
}

/**
 * Сохраняет выбранный прокси до обращения к Telegram; ошибка прерывает вход.
 * @param form - Форма первого шага входа.
 * @param url - Созданная карточка аккаунта.
 * @param signal - Сигнал отмены операции.
 */
export async function saveLoginProxy(form: HTMLFormElement | undefined, url: string, signal: AbortSignal) {
  if (!form) return;
  const values = new FormData(form);
  if (!values.has('loginProxy')) return;
  const id = values.get('catalogProxy');
  const result = id
    ? await apiRequest('PUT', url + '/proxies/from-catalog', { id }, { signal })
    : await apiRequest('PUT', url + '/proxy', { proxy: manualProxy(values) }, { signal });
  if (result?.ok === false) throw new Error(result.message || 'Не удалось сохранить прокси');
}
