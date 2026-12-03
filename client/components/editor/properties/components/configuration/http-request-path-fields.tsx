/** @fileoverview Поля подстановки для шаблона пути HTTP-запроса в панели свойств ноды. */
import { useId, useState } from 'react';
import { BookmarkPlus, Pencil } from 'lucide-react';
import type { OperationParameter, OperationTemplate } from '@shared/api-collections/types';
import { Input } from '@/components/ui/input';
import type { Variable } from '../../../inline-rich/types';
import { VariableSelector } from '../variables/variable-selector';
import { HttpPathTokenDestination } from './http-path-token-destination';

/** Редактируемый параметр текущего шаблона URL. */
interface HttpPathRow {
  /** Имя параметра между фигурными скобками. */
  name: string;
  /** Значение, введённое для данного запроса. */
  value: string;
}

/** Значения параметров пути и их метаданные из OpenAPI. */
interface HttpRequestPathFieldsProps {
  /** Уникальные параметры в порядке их появления в шаблоне. */
  rows: readonly HttpPathRow[];
  /** Сведения об операции для подписей и описаний. */
  parameters?: readonly OperationParameter[];
  /** Описания переменных в пути базового адреса выбранного сервера. */
  serverPathParameters?: OperationTemplate['serverPathParameters'];
  /** Переменные сценария, доступные для подстановки в поле пути. */
  textVariables?: Variable[];
  /** Имя переменной назначения для значения token. */
  tokenVariable?: string;
  /** Записывает имя назначения либо отключает запоминание при очистке. */
  onTokenVariableChange?: (name: string) => void;
  /** Обновляет одно значение в шаблоне пути. */
  onChange: (name: string, value: string) => void;
}

/**
 * Показывает доступные поля для непосредственного ввода значений в путь HTTP-запроса.
 * @param props - Параметры, значения текущей ноды и обработчик изменения.
 * @returns Секцию панели свойств или null для адреса без параметров пути.
 */
export function HttpRequestPathFields({ rows, parameters, serverPathParameters, textVariables = [],
    tokenVariable = '', onTokenVariableChange, onChange }: HttpRequestPathFieldsProps) {
  const sectionId = useId();
  const [editing, setEditing] = useState(false);
  if (!rows.length) return null;
  const hints = new Map(parameters?.filter(parameter => parameter.in === 'path')
    .map(parameter => [parameter.name, parameter] as const));
  return <section aria-labelledby={sectionId} className="min-w-0 space-y-3 px-4 py-3">
    <h3 id={sectionId} className="text-xs font-semibold text-foreground">Параметры пути</h3>
    {rows.map(({ name, value }, index) => {
      const id = `${sectionId}-field-${index}`;
      const destinationId = id + '-destination';
      const canSetDestination = name === 'token' && !!onTokenVariableChange;
      /** После закрытия редактора клавиатурный ввод возвращается к параметру пути. */
      const closeDestination = () => { setEditing(false); document.getElementById(id)?.focus(); };
      const field = hints.get(name);
      const title = field?.title?.trim();
      const description = field?.description?.trim() || serverPathParameters?.find(hint => hint.name === name)?.description;
      const showTitle = !!title && title !== name;
      const describedBy = [showTitle && id + '-title', description && id + '-hint'].filter(Boolean).join(' ');
      return <div key={name} className="min-w-0 space-y-1">
        <label htmlFor={id} className="block font-mono text-xs font-medium text-foreground [overflow-wrap:anywhere]">
          {name}{field?.required && <span aria-hidden="true" className="ml-0.5 text-destructive">*</span>}
        </label>
        {showTitle && <p id={id + '-title'} className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{title}</p>}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1">
          <Input id={id} type="text" value={value} placeholder={`{${name}}`}
            aria-required={field?.required || undefined} aria-describedby={describedBy || undefined}
            autoComplete="off" autoCapitalize="none" spellCheck={false} className="h-8 w-full min-w-0 font-mono text-xs"
            onChange={event => onChange(name, event.currentTarget.value)} />
          <VariableSelector buttonLabel={`Выбрать переменную для ${name}`} availableVariables={textVariables}
            menuAction={canSetDestination ? {
              label: tokenVariable ? 'Изменить переменную' : 'Сохранить в переменную',
              description: tokenVariable ? `{${tokenVariable}}` : 'Использовать токен в следующих нодах',
              icon: tokenVariable ? Pencil : BookmarkPlus,
              onSelect: () => setEditing(true),
              focusAfterClose: () => document.getElementById(destinationId)?.focus()
            } : undefined}
            onSelect={variable => onChange(name, `{${variable}}`)} />
        </div>
        {description && <p id={id + '-hint'} className="whitespace-pre-line text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {description}
        </p>}
        {name === 'token' && !canSetDestination && tokenVariable &&
          <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{`Сохранять в {${tokenVariable}}`}</p>}
        {canSetDestination && editing && <HttpPathTokenDestination id={destinationId} current={tokenVariable} variables={textVariables}
          onSave={target => { onTokenVariableChange?.(target); closeDestination(); }} onCancel={closeDestination} />}
      </div>;
    })}
  </section>;
}
