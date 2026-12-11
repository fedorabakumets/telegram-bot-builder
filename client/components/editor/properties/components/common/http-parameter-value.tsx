/** @fileoverview Ввод значения query-параметра или заголовка по описанию OpenAPI с поддержкой переменных. */
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Braces, List } from 'lucide-react';
import type { OperationEnumValue } from '@shared/api-collections/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { Variable } from '../../../inline-rich/types';
import { VariableSelector } from '../variables/variable-selector';
import { fitsNumberInput, httpValueChoices, httpValueKind, integerValueIssue, jsonValueIssue } from './http-parameter-value-kind';

/** Строковое значение HTTP-запроса, подсказки схемы и связи с подписями родительской строки. */
interface HttpParameterValueProps {
  /** Идентификатор для видимой подписи. */
  id: string;
  /** Точное имя параметра. */
  name: string;
  /** Строка из настроек HTTP-ноды. */
  value: string;
  /** Список для выбора переменной вместо ввода значения вручную. */
  textVariables?: Variable[];
  /** Сохраняет только введённое либо выбранное пользователем значение. */
  onChange: (value: string) => void;
  /** Тип значения по спецификации, включая nullable-вариант. */
  type?: string;
  /** Разрешённые скалярные варианты по спецификации. */
  enumValues?: readonly OperationEnumValue[];
  /** Обязателен ли параметр. */
  required?: boolean;
  /** Идентификаторы видимого заголовка и пояснения поля. */
  describedBy?: string;
  /** Подсказка при пустом вводе. */
  placeholder?: string;
  /** Удаляет необязательную пару из исходящего запроса. */
  onOmit?: () => void;
  /** У прежней явно сохранённой пары было пустое значение. */
  storedEmpty?: boolean;
  /** Даёт длинному тексту многострочное поле с изменяемой высотой. */
  multiline?: boolean;
}

/**
 * Даёт выбрать типизированное значение или ввести переменную, не преобразуя данные при открытии редактора.
 * @param props - Настройки поля и обработчики явного изменения пользователем.
 * @returns Контрол для строкового значения запроса.
 */
export function HttpParameterValue({ id, name, value, textVariables, onChange, type, enumValues, required, describedBy,
    placeholder, onOmit, storedEmpty, multiline }: HttpParameterValueProps) {
  const [mode, setMode] = useState<'auto' | 'raw' | 'schema'>('auto');
  const focusNext = useRef(false);
  const issueId = useId();
  const { kind, nullable } = httpValueKind(type);
  const choices = useMemo(() => httpValueChoices(kind, nullable, enumValues), [kind, nullable, enumValues]);
  const numeric = !choices && (kind === 'integer' || kind === 'number');
  const json = !choices && (kind === 'object' || kind === 'array');
  const choiceIndex = choices?.findIndex(choice => choice.value === value) ?? -1;
  const legacy = !!value && (choices ? choiceIndex < 0 : numeric && !fitsNumberInput(value));
  const raw = mode === 'raw' || (mode === 'auto' && legacy);
  const issue = json ? jsonValueIssue(value, kind, nullable) : numeric && kind === 'integer' ? integerValueIssue(value) : undefined;
  const note = issue ?? (numeric && legacy && !raw ? 'Введите число, чтобы заменить сохранённое значение.' : undefined);
  const label = name || 'параметра';
  const attributes = {
    id, 'aria-label': `Значение ${label}`, 'aria-required': required || undefined,
    'aria-describedby': [describedBy, note && issueId].filter(Boolean).join(' ') || undefined,
    'aria-invalid': issue ? true as const : undefined,
  };
  const inputClass = 'h-7 min-w-0 flex-1 font-mono text-xs';
  useLayoutEffect(() => {
    if (focusNext.current) document.getElementById(id)?.focus();
    focusNext.current = false;
  }, [mode, id]);

  const picker = textVariables && <VariableSelector buttonLabel={`Выбрать переменную для ${label}`} availableVariables={textVariables}
    onSelect={variable => {
      if (choices || numeric) setMode('raw');
      onChange(`{${variable}}`);
    }} />;
  if (json) return <><div className="min-w-0 flex-1 space-y-1">
    <Textarea {...attributes} value={value} onChange={event => onChange(event.target.value)} rows={2}
      placeholder={kind === 'array' ? '[]' : '{}'} spellCheck={false} className="min-h-12 resize-y font-mono text-xs" />
    {issue && <p id={issueId} role="status" className="text-xs text-destructive">{issue}</p>}
  </div>{picker}</>;
  if (multiline && !choices && !numeric) return <><Textarea {...attributes} value={value}
    placeholder={placeholder} rows={3} className="min-h-16 min-w-0 flex-1 resize-y font-mono text-xs"
    onChange={event => onChange(event.target.value)} />{picker}</>;
  if (!choices && !numeric) return <><Input {...attributes} value={value} placeholder={placeholder}
    className={inputClass} onChange={event => onChange(event.target.value)} />{picker}</>;

  const switchLabel = raw ? `Вернуться к вводу по типу для ${label}` : `Ввести переменную для ${label}`;
  const hasChoice = choiceIndex >= 0 && (value !== '' || storedEmpty);
  const omit = !required && !!onOmit;
  const selectedChoice = hasChoice ? 'choice:' + choiceIndex : value || storedEmpty ? 'saved' : omit ? 'omit' : 'unset';
  return <><div className="min-w-0 flex-1 space-y-1"><div className="flex min-w-0 items-center gap-1">
    {choices && !raw ? <select {...attributes}
      value={selectedChoice}
      onChange={event => {
        const selected = event.target.value;
        if (selected === 'omit') { onOmit?.(); return; }
        if (selected.startsWith('choice:')) onChange(choices[Number(selected.slice(7))].value);
      }} className={inputClass + ' rounded-md border border-input bg-background px-1 text-foreground'}>
      {!omit && <option disabled value="unset">Выберите значение</option>}
      {(value || storedEmpty) && !hasChoice && <option disabled value="saved">{value || 'Пустая строка'}</option>}
      {omit && <option value="omit">Не передавать</option>}
      {choices.map((choice, index) => <option key={choice.value} value={'choice:' + index}>{choice.label}</option>)}
    </select> : <Input {...attributes} type={numeric && !raw ? 'number' : 'text'}
      step={numeric && !raw ? kind === 'integer' ? 1 : 'any' : undefined}
      value={numeric && !raw && !fitsNumberInput(value) ? '' : value}
      placeholder={raw ? '{переменная}' : placeholder} className={inputClass}
      onChange={event => { if (!event.currentTarget.validity.badInput) onChange(event.target.value); }} />}
    <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={switchLabel}
      title={switchLabel} onClick={() => { focusNext.current = true; setMode(raw ? 'schema' : 'raw'); }}>
      {raw ? <List aria-hidden="true" size={14} /> : <Braces aria-hidden="true" size={14} />}
    </Button>
  </div>
    {note && <p id={issueId} role="status" className={issue ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>{note}</p>}
  </div>{picker}</>;
}
