/**
 * @fileoverview Секция WHERE для узла bot_table
 * @module components/editor/properties/components/configuration/bot-table-where-section
 */

import { Label } from '@/components/ui/label';
import { TableInput } from './bot-table-input';
import type { Variable } from '../../../inline-rich/types';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Условие WHERE */
interface WhereCondition {
  /** Имя колонки */
  column: string;
  /** Оператор сравнения */
  operator: string;
  /** Значение для сравнения */
  value: string;
}

/** Пропсы секции WHERE */
interface BotTableWhereSectionProps {
  /** Переменные проекта для выбора колонок и значений */
  variables?: Variable[];
  /** Массив условий */
  where: WhereCondition[];
  /** Колбэк при изменении */
  onChange: (where: WhereCondition[]) => void;
}

/** Метки операторов сравнения */
const OPERATOR_LABELS: Record<string, string> = {
  equals: '=',
  not_equals: '≠',
  greater_than: '>',
  less_than: '<',
  contains: '∋',
  is_empty: 'пусто',
  is_not_empty: 'не пусто',
};

/**
 * Секция условий WHERE для фильтрации строк таблицы
 * @param props - Пропсы компонента
 * @returns JSX-элемент секции
 */
export function BotTableWhereSection({ where, variables = [], onChange }: BotTableWhereSectionProps) {
  /** Добавить новое условие */
  const handleAdd = () => {
    onChange([...where, { column: '', operator: 'equals', value: '' }]);
  };

  /** Обновить условие по индексу */
  const handleUpdate = (index: number, field: keyof WhereCondition, val: string) => {
    const updated = [...where];
    updated[index] = { ...updated[index], [field]: val };
    onChange(updated);
  };

  /** Удалить условие по индексу */
  const handleRemove = (index: number) => {
    onChange(where.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Условие (WHERE)
      </Label>
      {where.map((cond, i) => (
        <div key={i} className="flex items-center gap-1">
          <TableInput variables={variables}
            value={cond.column}
            onValueChange={text => handleUpdate(i, 'column', text)}
            placeholder="колонка"
            className="text-xs h-7 min-w-0 flex-1 bg-white/60 dark:bg-slate-950/60"
          />
          <Select
            value={cond.operator || 'equals'}
            onValueChange={(val) => handleUpdate(i, 'operator', val)}
          >
            <SelectTrigger className="text-xs h-7 w-[72px] bg-white/60 dark:bg-slate-950/60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(OPERATOR_LABELS).map(([val, label]) => (
                <SelectItem key={val} value={val}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <TableInput variables={variables} template
            value={cond.value}
            onValueChange={text => handleUpdate(i, 'value', text)}
            placeholder="{user_id}"
            className="text-xs h-7 min-w-0 flex-1 bg-white/60 dark:bg-slate-950/60"
          />
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-red-400 hover:text-red-600"
            onClick={() => handleRemove(i)}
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
        <i className="fas fa-plus mr-1 text-xs" /> Добавить условие
      </Button>
    </div>
  );
}
