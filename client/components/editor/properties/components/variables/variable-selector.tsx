/**
 * @fileoverview Компонент селектора переменных для повторного использования
 * Использует тот же UI что и VariablesMenu для кнопки "+ Переменная"
 * @module variable-selector
 */

import { useId, useRef } from 'react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { VariableListContent } from '../../../inline-rich/components/variable-list-content';
import type { Variable } from '../../../inline-rich/types';

/** Пропсы компонента VariableSelector */
interface VariableSelectorProps {
  /** Подсказка, если в меню нет подходящих переменных. */
  emptyText?: string;
  /** Доступные переменные */
  availableVariables: Variable[];
  /** Функция выбора переменной */
  onSelect: (variableName: string) => void;
  /** Доступное название стандартной кнопки с учётом поля, для которого выбирают переменную. */
  buttonLabel?: string;
  /** Trigger для dropdown (опционально) */
  trigger?: React.ReactNode;
  /** Дополнительное действие над полем рядом со стандартным списком переменных. */
  menuAction?: {
    /** Видимое название пункта. */
    label: string;
    /** Пояснение действия или текущее назначение поля. */
    description: string;
    /** Значок действия в меню. */
    icon: LucideIcon;
    /** Открывает редактор, связанный с полем. */
    onSelect: () => void;
    /** Передаёт фокус редактору после закрытия меню. */
    focusAfterClose: () => void;
  };
}

/**
 * Компонент селектора переменных для повторного использования
 * @param {VariableSelectorProps} props - Пропсы компонента
 * @returns {JSX.Element} Селектор переменных
 */
export function VariableSelector({
  availableVariables,
  onSelect,
  emptyText,
  buttonLabel = 'Выбрать из списка',
  trigger,
  menuAction
}: VariableSelectorProps) {
  const pendingFocus = useRef<(() => void) | null>(null);
  const actionDescriptionId = useId();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {trigger || (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0 hover:bg-cyan-50 dark:hover:bg-cyan-900/20"
            title={buttonLabel}
            aria-label={buttonLabel}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 sm:w-64" onCloseAutoFocus={event => {
        if (!pendingFocus.current) return;
        event.preventDefault();
        pendingFocus.current();
        pendingFocus.current = null;
      }}>
        {menuAction && <>
          <DropdownMenuItem aria-label={menuAction.label} aria-describedby={actionDescriptionId} textValue={menuAction.label}
            className="cursor-pointer gap-2.5 rounded-md border border-border px-2 py-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            onSelect={() => { pendingFocus.current = menuAction.focusAfterClose; menuAction.onSelect(); }}>
            <menuAction.icon aria-hidden="true" className="text-primary" />
            <span className="min-w-0">
              <span className="block font-medium">{menuAction.label}</span>
              <span id={actionDescriptionId} className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">{menuAction.description}</span>
            </span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
        </>}
        <DropdownMenuLabel className="text-xs sm:text-sm font-semibold">
          {menuAction ? 'Подставить переменную' : '📌 Доступные переменные'}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <VariableListContent
          emptyText={emptyText}
          availableVariables={availableVariables}
          onSelect={onSelect}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
