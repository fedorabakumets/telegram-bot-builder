/**
 * @fileoverview Секция Row для узла bot_table (операции insert, upsert)
 * @module components/editor/properties/components/configuration/bot-table-row-section
 */

import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { TableInput } from './bot-table-input';
import type { Variable } from '../../../inline-rich/types';
import { Button } from '@/components/ui/button';

/** Пропсы секции Row */
interface BotTableRowSectionProps {
  /** Переменные проекта для выбора колонок и значений */
  variables?: Variable[];
  /** Объект строки: ключ — колонка, значение — данные */
  row: Record<string, string>;
  /** Колбэк при изменении */
  onChange: (row: Record<string, string>) => void;
}

/**
 * Секция данных строки для вставки/upsert
 * @param props - Пропсы компонента
 * @returns JSX-элемент секции
 */
export function BotTableRowSection({ row, variables = [], onChange }: BotTableRowSectionProps) {
  const entries = Object.entries(row);
  /** Пустое или совпадающее имя допустимо во время набора, но не в данных узла. */
  const [draft, setDraft] = useState<[string, string] | null>(null);

  /** Добавить новое поле */
  const handleAdd = () => {
    let index = entries.length + 1;
    while (Object.prototype.hasOwnProperty.call(row, `field_${index}`)) index++;
    const newKey = `field_${index}`;
    onChange({ ...row, [newKey]: '' });
  };

  /** Обновить ключ (переименовать колонку) */
  const handleKeyChange = (oldKey: string, newKey: string) => {
    if (!newKey.trim() || (oldKey !== newKey && Object.prototype.hasOwnProperty.call(row, newKey))) {
      setDraft([oldKey, newKey]);
      return;
    }
    setDraft(null);
    onChange(Object.fromEntries(entries.map(([key, value]) => [key === oldKey ? newKey : key, value])));
  };

  /** Обновить значение */
  const handleValueChange = (key: string, value: string) => {
    onChange({ ...row, [key]: value });
  };

  /** Удалить поле */
  const handleRemove = (key: string) => {
    const updated = { ...row };
    delete updated[key];
    onChange(updated);
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Данные строки
      </Label>
      {/* Имя меняется при каждом нажатии, поэтому привязываем поле к позиции. */}
      {entries.map(([key, value], index) => (
        <div key={index} className="flex items-center gap-1.5">
          <TableInput variables={variables}
            value={draft?.[0] === key ? draft[1] : key}
            aria-invalid={draft?.[0] === key}
            onBlur={() => setDraft(null)}
            onValueChange={text => handleKeyChange(key, text)}
            placeholder="колонка"
            className="text-xs h-7 min-w-0 flex-1 bg-white/60 dark:bg-slate-950/60"
          />
          <span className="text-xs text-muted-foreground">=</span>
          <TableInput variables={variables} template
            value={value}
            onValueChange={text => handleValueChange(key, text)}
            placeholder="{user_id}"
            className="text-xs h-7 min-w-0 flex-1 bg-white/60 dark:bg-slate-950/60"
          />
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-red-400 hover:text-red-600"
            onClick={() => handleRemove(key)}
          >
            <i className="fas fa-times text-xs" />
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        className="text-xs h-7 w-full"
        onClick={handleAdd}
      >
        <i className="fas fa-plus mr-1 text-xs" /> Добавить поле
      </Button>
    </div>
  );
}
