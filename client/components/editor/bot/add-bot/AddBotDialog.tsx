/** @fileoverview Единое окно подключения бота BotFather или Telegram-аккаунта проекта. */
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { AddBotDialogHeader } from './AddBotDialogHeader';
import { AddBotProjectSelect } from './AddBotProjectSelect';
import { AddBotHelpBox } from './AddBotHelpBox';
import { AddBotTokenInput } from './AddBotTokenInput';
import { AddBotTokenSelect } from './AddBotTokenSelect';
import { AddBotDialogActions } from './AddBotDialogActions';
import { AddUserbot } from './AddUserbot';
import type { BotToken } from '@shared/schema';

/** Режим добавления токена BotFather. */
type TokenMode = 'new' | 'existing';

/** Свойства диалога подключения. */
interface AddBotDialogProps {
  /** Показывать ли диалог. */
  showAddBot: boolean;
  /** Управление видимостью диалога. */
  setShowAddBot: (show: boolean) => void;
  /** Пользователь, для которого загружаются аккаунты. */
  actorId: number | null;
  /** Открывает подключённый аккаунт в выбранном проекте. */
  onAccountConnected: (projectId: number, accountId: number) => void;
  /** Выбранный проект. */
  projectForNewBot: number | null;
  /** Меняет проект подключения. */
  setProjectForNewBot: (projectId: number | null) => void;
  /** Доступные проекты. */
  projects: any[];
  /** Токен нового бота. */
  newBotToken: string;
  /** Обновляет токен нового бота. */
  setNewBotToken: (token: string) => void;
  /** Идёт ли проверка токена. */
  isParsingBot: boolean;
  /** Мутация создания бота. */
  createBotMutation: any;
  /** Обработчик добавления бота. */
  handleAddBot: (selectedTokenId?: number | null) => void;
  /** Токены из всех проектов для выбора существующего бота. */
  allTokensFlat: (BotToken & { projectId: number })[];
}

/**
 * Изолирует состояние формы между открытиями, включая закрытие родительским компонентом.
 * @param props - Состояние окна и обработчики подключения
 * @returns Диалог или отсутствие формы
 */
export function AddBotDialog(props: AddBotDialogProps) {
  return props.showAddBot ? <ConnectionDialog key={props.actorId} {...props} /> : null;
}

/**
 * Разделяет авторизацию Telegram-аккаунта и действия с токенами BotFather.
 * @param props - Проект и действия подключения
 * @returns Открытое окно с одной активной формой
 */
function ConnectionDialog(props: AddBotDialogProps) {
  const { actorId, projectForNewBot, projects, allTokensFlat, onAccountConnected,
    isParsingBot, createBotMutation, newBotToken, setNewBotToken } = props;
  const [userbot, setUserbot] = useState(false);
  const [mode, setMode] = useState<TokenMode>('new');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const tokens = useMemo(() => allTokensFlat.filter(t => t.projectId !== projectForNewBot),
    [allTokensFlat, projectForNewBot]);
  const existing = mode === 'existing' && tokens.length > 0;
  const busy = isParsingBot || createBotMutation.isPending;

  /** Удаляет прежний ввод при смене проекта, способа подключения или закрытии. */
  function clearToken() {
    setNewBotToken('');
    setSelectedId(null);
    setMode('new');
  }

  /** Закрывает окно одинаково при отмене, нажатии Escape, крестика и после входа. */
  function close() {
    clearToken();
    props.setProjectForNewBot(null);
    props.setShowAddBot(false);
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
      <DialogContent hideClose={busy} className="max-h-[90dvh] grid-cols-1 gap-3 overflow-y-auto sm:max-w-md">
        <AddBotDialogHeader userbot={userbot} disabled={busy}
          onChange={next => { clearToken(); setUserbot(next); }} />
        {/** Проект должен совпадать с адресатом уже отправленного запроса BotFather. */}
        <fieldset disabled={busy} className="min-w-0">
          <AddBotProjectSelect projects={projects} projectForNewBot={projectForNewBot}
            setProjectForNewBot={id => { clearToken(); props.setProjectForNewBot(id); }} />
        </fieldset>
        {userbot ? projectForNewBot ? (
          <AddUserbot key={`${actorId}:${projectForNewBot}`} projectId={projectForNewBot}
            actorId={actorId} onCancel={close}
            onConnected={id => { close(); onAccountConnected(projectForNewBot, id); }} />
        ) : (
          <>
            <p role="status" className="text-sm text-muted-foreground">Выберите проект для подключения юзербота.</p>
            <Button type="button" variant="outline" onClick={close}>Отмена</Button>
          </>
        ) : (
          <>
            {tokens.length > 0 && (
              <div role="group" aria-label="Источник токена" className="grid grid-cols-2 gap-2">
                {(['existing', 'new'] as const).map(value => (
                  <Button key={value} type="button" variant="outline" disabled={busy}
                    aria-pressed={value === mode} onClick={() => setMode(value)}
                    className="h-auto whitespace-normal px-2 py-2 text-xs aria-pressed:border-blue-600 aria-pressed:bg-blue-600 aria-pressed:text-white sm:text-sm">
                    {value === 'existing' ? 'Выбрать существующий' : 'Ввести новый'}
                  </Button>
                ))}
              </div>
            )}
            {existing ? (
              <AddBotTokenSelect tokens={tokens} selectedTokenId={selectedId} onSelect={setSelectedId} />
            ) : (
              <>
                <AddBotHelpBox />
                <AddBotTokenInput newBotToken={newBotToken} setNewBotToken={setNewBotToken}
                  isParsingBot={isParsingBot} createBotMutation={createBotMutation} projectForNewBot={projectForNewBot} />
              </>
            )}
            <AddBotDialogActions isParsingBot={isParsingBot} createBotMutation={createBotMutation}
              newBotToken={newBotToken} projectForNewBot={projectForNewBot}
              handleAddBot={() => props.handleAddBot(existing ? selectedId : null)}
              onCancel={close} tokenMode={existing ? 'existing' : 'new'} selectedTokenId={selectedId} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
