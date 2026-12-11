/** @fileoverview Выбор переменной рядом с текстовым полем HTTP-ноды. */
import { useRef, type ReactNode } from 'react';
import type { Variable } from '../../../inline-rich/types';
import { VariableSelector } from '../variables/variable-selector';

/** Поле, поддерживающее подстановку переменных. */
interface HttpVariableFieldProps {
  /** Показываемое имя поля для кнопки выбора. */
  label: string;
  /** Текущий текст поля. */
  value: string;
  /** Переменные текущего сценария. */
  variables?: Variable[];
  /** Дописывает ссылку, если пользователь открыл меню прямо из многострочного поля. */
  append?: boolean;
  /** Сохраняет значение после подстановки. */
  onChange: (value: string) => void;
  /** Поле ввода, в котором запоминается выделение. */
  children: ReactNode;
}

/**
 * Вставляет ссылку в последнее выделение или подставляет её целиком при выборе без фокуса в поле.
 * @param props - Поле и параметры подстановки.
 * @returns Поле с компактным меню справа.
 */
export function HttpVariableField({ label, value, variables, append, onChange, children }: HttpVariableFieldProps) {
  const selection = useRef<{ /** Текст до открытия меню. */ value: string; /** Начало выделения. */ start: number; /** Конец выделения. */ end: number } | null>(null);
  if (!variables) return <>{children}</>;

  return <div className="flex min-w-0 flex-1 items-start gap-1">
    <div className="min-w-0 flex-1" onBlurCapture={event => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
      if (field.selectionStart === null || field.selectionEnd === null) return;
      selection.current = { value: field.value, start: field.selectionStart, end: field.selectionEnd };
    }}>{children}</div>
    <VariableSelector buttonLabel={`Выбрать переменную для ${label}`} availableVariables={variables}
      onSelect={name => {
        const reference = `{${name}}`;
        const range = selection.current;
        selection.current = null;
        const start = range?.value === value ? range.start : append ? value.length : 0;
        const end = range?.value === value ? range.end : value.length;
        onChange(value.slice(0, start) + reference + value.slice(end));
      }} />
  </div>;
}
