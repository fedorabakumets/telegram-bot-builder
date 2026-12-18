/** @fileoverview Подключение Telegram-аккаунта выбранного проекта без создания токена BotFather. */
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { AccountLiveSession } from '../accounts/account-live-session';
import type { MockAccountBot } from '../accounts/mock-account-types';
import { useProjectTelegramAccounts } from '../accounts/use-project-telegram-accounts';

/** Привязка ботов выполняется отдельно, после подтверждения аккаунта. */
const noBots: MockAccountBot[] = [];
/** Не создаём вторую карточку, если окно успели закрыть и открыть во время запроса. */
const creating = new Map<string, Promise<number>>();

interface AddUserbotProps {
  /** Выбранный в диалоге проект. */
  projectId: number;
  /** Пользователь, открывший диалог. */
  actorId: number | null;
  /** Открывает карточку после подтверждения авторизации. */
  onConnected: (accountId: number) => void;
  /** Закрывает окно без удаления черновика. */
  onCancel: () => void;
}

/**
 * Изолирует незавершённый вход при смене пользователя или проекта.
 * @param props - Выбор проекта и действия диалога.
 * @returns Форма подключения для текущей пары пользователя и проекта.
 */
export function AddUserbot(props: AddUserbotProps) {
  return <ProjectLogin key={`${props.actorId}:${props.projectId}`} {...props} />;
}

/**
 * Возобновляет вход только в принадлежащую проекту незавершённую карточку.
 * @param props - Контекст авторизации в пределах открытого окна.
 * @returns Форма или причина недоступности подключения.
 */
function ProjectLogin({ projectId, actorId, onConnected, onCancel }: AddUserbotProps) {
  const model = useProjectTelegramAccounts(projectId, noBots, actorId);
  const scope = `userbot:${actorId}:${projectId}`;
  const [draft, setDraft] = useState(() => Number(sessionStorage.getItem(scope)) || null);
  const [pending, setPending] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const active = useRef(false);
  const created = useRef<number | null>(null);
  const [awaitingList, setAwaitingList] = useState(false);
  const card = model.accounts.find(item => item.id === String(draft));
  const available = !!actorId && !model.demo && !model.pending && !model.error && model.canManage;
  const stale = draft && !awaitingList && (!card || card.status === 'connected');
  const verification = pending || !!card?.sessionKind;

  useLayoutEffect(() => {
    active.current = true;
    /** После быстрого повторного открытия принимаем результат уже начатого создания. */
    void creating.get(scope)?.then(id => {
      if (active.current) {
        created.current = id;
        setAwaitingList(true);
        setDraft(id);
      }
    }, () => { /** Ошибка создания показана в модели проекта. */ });
    return () => { active.current = false; };
  }, [scope]);

  useLayoutEffect(() => {
    /** После загрузки карточки источником её состояния становится список проекта. */
    if (card && awaitingList) setAwaitingList(false);
    if (!available || !stale) return;
    sessionStorage.removeItem(scope);
    sessionStorage.removeItem('telegram-login-stage:' + scope);
    created.current = null;
    setPending(false);
    setDraft(null);
  }, [scope, available, stale, card, awaitingList]);

  /**
   * Запрашивает карточку только после проверки заполненной формы.
   * @returns Адрес, по которому разрешено продолжать авторизацию.
   */
  async function prepareUrl(): Promise<string> {
    if (!available || !active.current) throw new Error('Подключение недоступно');
    let id = created.current ?? draft;
    if (!id) {
      let creation = creating.get(scope);
      if (!creation) {
        creation = model.write('POST', '', { name: `Аккаунт ${model.accounts.length + 1}` }).then(account => {
          if (!account?.id) throw new Error('Не удалось создать карточку аккаунта');
          sessionStorage.setItem(scope, String(account.id));
          return account.id;
        }).finally(() => creating.delete(scope));
        creating.set(scope, creation);
      }
      id = await creation;
      if (!active.current) throw new Error('Окно подключения закрыто');
      created.current = id;
      setAwaitingList(true);
      setDraft(id);
    }
    return `${model.path}/${id}`;
  }

  /**
   * При отложенной проверке оставляет форму открытой без повторного импорта.
   * @param verified - Подтвердил ли Telegram авторизацию.
   */
  function saved(verified: boolean) {
    const id = created.current ?? draft;
    if (!active.current || !id) return;
    void model.refreshAccounts();
    if (!verified) { setPending(true); return; }
    sessionStorage.removeItem(scope);
    sessionStorage.removeItem('telegram-login-stage:' + scope);
    onConnected(id);
  }

  /** Открывает новую форму, оставляя предыдущую карточку в разделе «Аккаунты». */
  function startAnother() {
    sessionStorage.removeItem(scope);
    sessionStorage.removeItem('telegram-login-stage:' + scope);
    created.current = null;
    setPending(false);
    setAwaitingList(false);
    setDraft(null);
    setFormKey(previous => previous + 1);
  }

  const notice = !actorId ? 'Войдите, чтобы подключить Telegram-аккаунт.'
    : model.demo ? 'Подключение Telegram-аккаунтов отключено.'
    : model.pending ? 'Загрузка аккаунтов…'
    : model.error ? 'Не удалось загрузить аккаунты проекта.'
    : !model.canManage ? 'Подключить аккаунт может только владелец проекта.' : '';
  return <div className="min-w-0 space-y-3">
    {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : !stale && (
      /** Каталог прокси доступен до создания черновика. */
      <AccountLiveSession key={formKey} projectPath={model.path} url={draft ? `${model.path}/${draft}` : ''} prepareUrl={prepareUrl}
        stageScope={scope} compactImport pendingVerification={verification} onSaved={saved} />
    )}
    {available && !stale && verification && <Button type="button" className="w-full" variant="secondary"
      onClick={startAnother}>Подключить другой аккаунт</Button>}
    <Button type="button" className="w-full" variant="outline" onClick={onCancel}>Отмена</Button>
  </div>;
}
