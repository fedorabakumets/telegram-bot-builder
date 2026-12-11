/** @fileoverview Настройка пользовательской переменной для запоминания значения параметра token. */
import { useState } from 'react';
import { isHttpTokenVariableName } from '@shared/http-path-token-variable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Variable } from '../../../inline-rich/types';
import { VariableSelector } from '../variables/variable-selector';

/** Настройки редактора назначения, независимого от ввода исходного значения в путь. */
interface HttpPathTokenDestinationProps {
  /** Идентификатор ввода для доступной подписи и установки фокуса из меню. */
  id: string;
  /** Ранее назначенное имя без фигурных скобок. */
  current: string;
  /** Переменные текущего сценария для выбора существующего имени. */
  variables: Variable[];
  /** Записывает имя или отключает запоминание при передаче пустой строки. */
  onSave: (name: string) => void;
  /** Закрывает редактор, сохраняя прежнее назначение. */
  onCancel: () => void;
}

/**
 * Позволяет напечатать или выбрать имя назначения и подтвердить его отдельно от значения token.
 * @param props - Имя назначения, доступные переменные и команды редактирования.
 * @returns Редактор, размещаемый под полем пути.
 */
export function HttpPathTokenDestination({ id, current, variables, onSave, onCancel }: HttpPathTokenDestinationProps) {
  const [name, setName] = useState(current);
  const [attempted, setAttempted] = useState(false);
  const invalid = attempted && !isHttpTokenVariableName(name);
  const available = variables.filter(variable => isHttpTokenVariableName(variable.name));
  /** Подтверждает корректный ввод или возвращает фокус к имени с пояснением. */
  function save() {
    if (isHttpTokenVariableName(name)) { onSave(name); return; }
    setAttempted(true);
    document.getElementById(id)?.focus();
  }
  return <div className="min-w-0 space-y-2 rounded-md border border-border p-2" onKeyDown={event => {
    if (event.key === 'Escape' && !event.defaultPrevented && event.currentTarget.contains(event.target as Element)) {
      event.preventDefault(); event.stopPropagation(); onCancel();
    }
  }}>
    <label htmlFor={id} className="block text-xs font-medium text-foreground">Имя переменной</label>
    <div className="flex min-w-0 items-center gap-1">
      <Input id={id} value={name} onChange={event => setName(event.currentTarget.value)}
        onKeyDown={event => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault(); save();
        }}
        aria-required="true" aria-invalid={invalid || undefined} aria-describedby={invalid ? id + '-error' : undefined}
        autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="api_token"
        className="h-8 min-w-0 flex-1 font-mono text-xs" />
      {available.length > 0 && <VariableSelector buttonLabel="Выбрать имя переменной" availableVariables={available} onSelect={setName} />}
    </div>
    {invalid && <p id={id + '-error'} role="alert" className="text-xs text-destructive">
      Укажите имя пользовательской переменной без скобок, например api_token.
    </p>}
    <div className="flex flex-wrap gap-1">
      <Button type="button" size="sm" className="h-7 px-2 text-xs" onClick={save}>Сохранить</Button>
      <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={onCancel}>Отмена</Button>
      {current && <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onSave('')}>Отключить</Button>}
    </div>
  </div>;
}
