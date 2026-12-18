/** @fileoverview Поле таблицы с выбором имени колонки или вставкой значения переменной. */
import { useRef, type ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { BotTableColumnSelector } from './bot-table-column-selector';
import { VariableSelector } from '../variables/variable-selector';
import type { Variable } from '../../../inline-rich/types';

interface TableInputProps extends Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> {
  /** Содержимое поля */
  value: string;
  /** Переменные проекта */
  variables: Variable[];
  /** Вставлять ссылку в текст вместо выбора имени колонки */
  template?: boolean;
  /** Обновляет данные узла */
  onValueChange: (value: string) => void;
}

/**
 * Использует позицию курсора или выделение для вставки переменной в выражение.
 * @param props - Настройки поля и список переменных
 * @returns Поле ввода с кнопкой выбора
 */
export function TableInput({ value, variables, template, onValueChange, ...props }: TableInputProps) {
  const input = useRef<HTMLInputElement>(null);

  /**
   * Подставляет имя колонки или ссылку на переменную.
   * @param name - Имя без фигурных скобок
   */
  function select(name: string) {
    const field = input.current;
    if (!template || !field) return onValueChange(name);
    const text = field.value;
    const start = field.selectionStart ?? text.length;
    const end = field.selectionEnd ?? start;
    const token = '{' + name + '}';
    onValueChange(text.slice(0, start) + token + text.slice(end));
    requestAnimationFrame(() => {
      if (!field.isConnected) return;
      field.focus();
      field.setSelectionRange(start + token.length, start + token.length);
    });
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <Input {...props} ref={input} value={value} onChange={event => onValueChange(event.target.value)} />
      {/* Выбор колонки доступен только для имён, значения принимают шаблоны. */}
      {!template && <BotTableColumnSelector value={value} onSelect={onValueChange} />}
      <VariableSelector availableVariables={variables} onSelect={select}
        buttonLabel={template ? 'Вставить переменную в значение' : 'Выбрать имя колонки из переменных'} />
    </div>
  );
}
