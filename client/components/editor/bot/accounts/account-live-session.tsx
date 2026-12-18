/** @fileoverview Авторизация и импорт сессии Telegram-аккаунта проекта. */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiRequest } from '@/queryClient';
import { AccountTdataFields } from './account-tdata-fields';
import { buildLiveSessionRequest } from './build-live-session-request';
import { AccountLoginProxy, saveLoginProxy } from './account-login-proxy';

/** Этап формы авторизации. */
type Stage = 'start' | 'code' | 'password';
/** Свойства формы подключения. */
interface AccountLiveSessionProps {
  /** Адрес списка аккаунтов до создания первой карточки. */ projectPath?: string;
  /** Путь API аккаунта либо пустая строка до создания. */ url: string;
  /** Обновляет открытые сведения об аккаунте. */ onSaved: (verified: boolean) => void;
  /** Сессия уже ждёт проверки. */ pendingVerification?: boolean;
  /** Создаёт карточку при первой отправке формы. */ prepareUrl?: () => Promise<string>;
  /** Стабильная область шага входа при создании карточки. */ stageScope?: string;
  /** Предлагает только доступные способы входа. */ compactImport?: boolean;
  /** Блокирует удаление во время авторизации. */ onPending?: (value: boolean) => void;
}
/**
 * Подключает аккаунт по номеру, файлу сессии или папке Telegram Desktop.
 * @param props - Путь аккаунта и обновление состояния холста.
 * @returns Панель подключения.
 */
export function AccountLiveSession({ url, projectPath, onSaved, pendingVerification, prepareUrl, stageScope, compactImport, onPending }: AccountLiveSessionProps) {
  const id = useId();
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const [kind, setKind] = useState('phone');
  /** Восстанавливает шаг входа в этой вкладке без записи кода и пароля. */
  const stageKey = 'telegram-login-stage:' + (stageScope ?? url);
  const [stage, updateStage] = useState<Stage>(() => {
    const saved = url && sessionStorage.getItem(stageKey);
    return saved === 'password' || saved === 'code' ? saved : 'start';
  });
  /** Запоминает следующий шаг после ответа Telegram. @param next - Следующий этап. */
  function setStage(next: Stage) {
    if (next === 'start') sessionStorage.removeItem(stageKey);
    else sessionStorage.setItem(stageKey, next);
    updateStage(next);
  }
  /** Номер текущей попытки входа для шагов кода и пароля. */
  const [loginPhone, setLoginPhone] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => { onPending?.(pending); return () => onPending?.(false); }, [pending, onPending]);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState(false);
  const files = kind === 'session' || kind === 'session-json';
  const phone = kind === 'phone';

  /** Отправляет данные шага. @param event - Событие формы либо отсутствие при повторной проверке. */
  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (request.current || (!event && !url)) return;
    const form = event?.currentTarget;
    const enteredPhone = form ? String(new FormData(form).get('phone') ?? '').trim() : '';
    request.current = new AbortController();
    const { signal } = request.current;
    setPending(true);
    setMessage('');
    setFailure(false);
    try {
      const { path, body } = await buildLiveSessionRequest({ form, kind, stage });
      if (signal.aborted) return;
      const target = url || await prepareUrl?.();
      if (signal.aborted) return;
      if (!target) throw new Error('Не удалось создать карточку аккаунта');
      /** Сервер использует сохранённый прокси уже при первой проверке импортированной сессии. */
      if (stage === 'start') await saveLoginProxy(form, target, signal);
      if (signal.aborted) return;
      const result = await apiRequest('POST', `${target}${path}`, body, { signal });
      if (signal.aborted) return;
      if (result.ok === false) throw new Error(result.message || 'Не удалось подключить аккаунт');
      form?.reset();
      if (form && phone && stage === 'start') setLoginPhone(enteredPhone);
      if (result.stage === 'code' || result.stage === 'password') setStage(result.stage);
      else {
        setStage('start');
        setMessage(result.stage === 'pending' ? result.message ?? 'Сессия сохранена и ожидает проверки' : 'Аккаунт подключён');
        onSaved(result.stage === 'done');
      }
    } catch (error) {
      if (signal.aborted) return;
      setMessage(error instanceof Error ? error.message : 'Не удалось подключить аккаунт');
      setFailure(true);
    } finally {
      request.current = null;
      if (!signal.aborted) setPending(false);
    }
  }

  return (
    <section aria-label="Сессия Telegram" className="space-y-2">
      {!compactImport && <h3 className="text-sm font-semibold">Подключение Telegram</h3>}
      <div className={compactImport ? 'min-w-0 space-y-2' : 'space-y-3 rounded-lg border border-border p-3'}>
        {pendingVerification && <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Сохранённая сессия ожидает проверки.</p>
          <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => void submit()}>Повторить проверку</Button>
        </div>}
        {!(compactImport && pendingVerification) && <>
          <Label htmlFor={id}>Способ подключения</Label>
          <select id={id} value={kind} disabled={pending || stage !== 'start'}
            className="h-9 w-full rounded-md border bg-background px-2 text-sm"
            onChange={event => { setKind(event.target.value); setMessage(''); }}>
            <option value="phone">По номеру и коду Telegram</option>
            <option value="string-session">Строка сессии</option>
            <option value="session">Файл .session</option>
            <option value="session-json">Файлы .session и .json</option>
            <option value="tdata">Telegram Desktop (tdata)</option>
          </select>
          {/** Форма выбранного способа входа сразу под списком. */}
          <form key={`${kind}-${stage}`} className="space-y-3" onSubmit={submit} autoComplete="off">
            {stage === 'start' && kind !== 'tdata' && (
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="min-w-0 space-y-1 text-xs">API ID<Input name="apiId" inputMode="numeric" required={kind !== 'session-json'} /></label>
                <label className="min-w-0 space-y-1 text-xs">API Hash<Input name="apiHash" type="password" required={kind !== 'session-json'} /></label>
              </div>
            )}
            {phone && stage === 'start' && <label className="block space-y-1 text-xs">Номер телефона<Input name="phone" type="tel" placeholder="+12345678900" required /></label>}
            {phone && stage !== 'start' && loginPhone && <p className="text-sm">Номер телефона <bdi>{loginPhone}</bdi></p>}
            {phone && stage === 'code' && <label className="block space-y-1 text-xs">Код из Telegram<Input name="code" inputMode="numeric" autoComplete="one-time-code" required /></label>}
            {phone && stage === 'password' && <label className="block space-y-1 text-xs">Пароль двухэтапной проверки<Input name="password" type="password" required /></label>}
            {files && <label className="block space-y-1 text-xs">Файл сессии<Input name="session" type="file" accept=".session" required /></label>}
            {kind === 'session-json' && <label className="block space-y-1 text-xs">Дополнительные данные<Input name="metadata" type="file" accept=".json,application/json" required /></label>}
            {kind === 'string-session' && <label className="block space-y-1 text-xs">Строка сессии<Input name="sessionString" type="password" required /></label>}
            {kind === 'tdata' && <AccountTdataFields />}
            {stage === 'start' && <AccountLoginProxy projectPath={projectPath ?? url.slice(0, url.lastIndexOf('/'))} />}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" type="submit" disabled={pending} className={compactImport ? 'h-10 flex-1' : undefined}>
                {pending ? 'Подключение…' : phone ? stage === 'start' ? 'Отправить код' : 'Подтвердить' : 'Импортировать'}
              </Button>
              {stage !== 'start' && <Button size="sm" type="button" variant="outline" disabled={pending}
                onClick={() => { setStage('start'); setMessage(''); }}>Начать заново</Button>}
            </div>
          </form>
        </>}
        {message && <p role={failure ? 'alert' : 'status'} className={failure ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>{message}</p>}
      </div>
    </section>
  );
}
