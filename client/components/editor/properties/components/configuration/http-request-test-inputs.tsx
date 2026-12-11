/** @fileoverview Временные подстановки переменных и выбор подключения для пробного HTTP-запроса. */
import { useId, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { BotToken } from '@shared/schema';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getQueryFn } from '@/queryClient';
import { getBotProfileLabels } from '@/components/editor/bot/canvas/bot-profile-labels';

/** Только публичные поля бота, необходимые для подписи в списке. */
type BotChoice = Pick<BotToken, 'id' | 'name' | 'botFirstName' | 'botUsername'>;

/** Данные и обработчики текущего сеанса тестирования. */
interface HttpRequestTestInputsProps {
  /** Проект, которому принадлежат подключения. */
  projectId?: number;
  /** Ввод JSON до отправки теста. */
  variablesText: string;
  /** Пустые параметры в строке запроса. */
  emptyQueryNames?: string[];
  /** Параметры, для которых тестовый JSON предлагает примеры. */
  exampleQueryNames?: string[];
  /** Ссылки запроса, для которых нужно вручную задать значение. */
  missingVariables?: string[];
  /** Идентификатор явно выбранного подключения. */
  botTokenId?: number;
  /** Изменяет только черновик теста. */
  onVariablesTextChange: (value: string) => void;
  /** Выбирает подключение по ID либо убирает выбор. */
  onBotTokenIdChange: (value: number | undefined) => void;
  /** Блокирует изменение запроса во время выполнения. */
  disabled?: boolean;
}

/**
 * Проверяет JSON до отправки, сохраняя исходные типы вложенных значений.
 * @param text - Содержимое поля тестовых переменных.
 * @returns Словарь переменных либо сообщение об ошибке без фрагментов ввода.
 */
export function parseHttpTestVariables(text: string): { variables: Record<string, unknown>; error?: undefined } | { error: string; variables?: undefined } {
  if (!text.trim()) return { variables: {} };
  try {
    const value: unknown = JSON.parse(text, (_key, item) => {
      if (typeof item === 'number' && !Number.isFinite(item)) throw new RangeError();
      return item;
    });
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return { error: 'Введите JSON-объект с именами переменных в ключах.' };
    }
    return { variables: value as Record<string, unknown> };
  } catch (error) {
    return { error: error instanceof RangeError ? 'Проверьте размер чисел и глубину вложенности JSON.'
      : 'Проверьте синтаксис JSON. Имена и строки заключаются в двойные кавычки.' };
  }
}

/**
 * Показывает тестовые значения и публичные имена ботов проекта без загрузки токена в форму.
 * @param props - Управляемые значения и обработчики открытого теста.
 * @returns Поля для подготовки разового запроса.
 */
export function HttpRequestTestInputs({ projectId, variablesText, emptyQueryNames = [], exampleQueryNames = [], missingVariables = [], botTokenId, onVariablesTextChange, onBotTokenIdChange, disabled }: HttpRequestTestInputsProps) {
  const id = useId();
  const variables = useMemo(() => parseHttpTestVariables(variablesText), [variablesText]);
  const bots = useQuery<BotChoice[]>({ queryKey: [`/api/projects/${projectId}/tokens`], enabled: !!projectId,
    queryFn: getQueryFn<BotChoice[]>({ on401: 'throw' }), staleTime: 60_000 });
  const choices = bots.data ?? [];
  return <div className="space-y-3">
    <div className="space-y-1.5">
      <Label htmlFor={id + '-variables'} className="text-xs">Тестовые переменные (JSON)</Label>
      <Textarea id={id + '-variables'} value={variablesText} onChange={event => onVariablesTextChange(event.target.value)}
        rows={3} className="min-h-16 font-mono text-xs" placeholder="{}"
        spellCheck={false} autoComplete="off" autoCapitalize="off" disabled={disabled}
        aria-invalid={Boolean(variables.error)} aria-describedby={id + '-variables-hint' + (variables.error ? ' ' + id + '-error' : '')} />
      <p id={id + '-variables-hint'} className="break-words text-xs text-muted-foreground">
        {emptyQueryNames.length > 0 && <>Пустые поля в «Query параметры» — <code>{emptyQueryNames.join(', ')}</code>. Введите значения рядом с их именами. </>}
        {missingVariables.length > 0 ? <>Задайте тестовые значения для <code>{missingVariables.join(', ')}</code> перед проверкой. </>
          : null}
        {exampleQueryNames.length > 0 ? <>Значения для <code>{exampleQueryNames.join(', ')}</code> заменяют query-параметры только при проверке.</>
          : <>Здесь задаются значения для ссылок в запросе, например <code>{'{переменная}'}</code>.</>}
      </p>
      {variables.error && <p id={id + '-error'} role="alert" className="text-xs text-destructive">{variables.error}</p>}
    </div>
    <div className="space-y-1.5">
      <Label htmlFor={id + '-bot'} className="text-xs">Подключение бота</Label>
      <select id={id + '-bot'} value={botTokenId ?? ''} disabled={disabled || !projectId || (choices.length === 0 && !botTokenId)}
        onChange={event => onBotTokenIdChange(event.target.value ? Number(event.target.value) : undefined)}
        aria-describedby={id + '-hint'}
        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-ring disabled:opacity-60">
        <option value="">Без подключения</option>
        {choices.map(bot => {
          const label = getBotProfileLabels(bot);
          return <option key={bot.id} value={bot.id}>{label.title}{label.username ? ` (@${label.username})` : ''}</option>;
        })}
      </select>
      <p id={id + '-hint'} className="text-xs text-muted-foreground">
        {projectId && bots.isLoading ? 'Загрузка подключений…' : projectId && bots.isError ? 'Не удалось загрузить подключения проекта.'
          : projectId && choices.length === 0 ? 'В проекте ещё нет подключённых ботов.'
          : <>Для Telegram Bot API сервер подставит токен выбранного бота в путь вместо <code>{'{token}'}</code> или <code>{'{bot_token}'}</code>.</>}
      </p>
    </div>
  </div>;
}
