/** @fileoverview Выбор имени пользовательской переменной для записи результата HTTP-ноды. */
import type { ReactNode } from 'react';
import { isHttpTokenVariableName } from '@shared/http-path-token-variable';
import type { Variable } from '../../../inline-rich/types';
import { VariableSelector } from '../variables/variable-selector';

/** Поле ввода имени переменной назначения. */
interface HttpOutputVariableFieldProps {
  /** Что сохраняется в выбранную переменную. */
  label: string;
  /** Доступные переменные текущего сценария. */
  variables?: Variable[];
  /** Принимает имя назначения без синтаксиса подстановки. */
  onSelect: (name: string) => void;
  /** Поле ручного ввода имени. */
  children: ReactNode;
}

/**
 * Показывает доступные для записи пользовательские имена рядом с вводом.
 * @param props - Поле ввода и параметры выбора назначения.
 * @returns Поле имени и меню переменных.
 */
export function HttpOutputVariableField({ label, variables = [], onSelect, children }: HttpOutputVariableFieldProps) {
  const writable = variables.filter(variable => isHttpTokenVariableName(variable.name) &&
    !variable.mediaType && variable.sourceTable !== 'bot_tables' && !['system', 'table', 'bot_table'].includes(variable.nodeType));
  return <div className="flex min-w-0 flex-1 items-center gap-1">
    <div className="min-w-0 flex-1">{children}</div>
    <VariableSelector buttonLabel={`Выбрать имя переменной для ${label}`} availableVariables={writable}
      emptyText="Нет подходящих переменных. Введите имя в поле." onSelect={onSelect} />
  </div>;
}
