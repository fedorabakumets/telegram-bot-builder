/** @fileoverview Поиск колонки выбранной таблицы по букве или имени. */
import { useState } from 'react';
import { Check, Columns3 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { useBotTableColumns } from './bot-table-columns-context';

interface BotTableColumnSelectorProps {
  /** Сохранённое имя колонки */
  value: string;
  /** Передаёт внутреннее имя без отображаемой подписи */
  onSelect: (name: string) => void;
}

/**
 * Поднимает точные совпадения с буквой или именем выше частичных.
 * @param label - Подпись с буквой и названием
 * @param search - Строка поиска
 * @param keywords - Внутреннее имя колонки
 * @returns Приоритет совпадения или ноль для скрытой колонки
 */
function matchColumn(label: string, search: string, keywords?: string[]) {
  const query = search.trim().toLowerCase();
  const text = label.toLowerCase();
  if (text.startsWith(query + ' — ') || keywords?.[0]?.toLowerCase() === query) return 1;
  return text.includes(query) ? 0.5 : 0;
}

/**
 * Показывает выбор существующих колонок, когда таблица содержит колонки.
 * @param props - Имя и обработчик выбора
 * @returns Кнопка с поиском или пустой результат
 */
export function BotTableColumnSelector({ value, onSelect }: BotTableColumnSelectorProps) {
  const columns = useBotTableColumns();
  const [open, setOpen] = useState(false);
  if (!columns.length) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Выбрать колонку таблицы" title={columns.find(col => col.name === value)?.label ?? 'Выбрать колонку таблицы'}>
          <Columns3 className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 max-w-[90vw] p-0">
        <Command filter={matchColumn}>
          <CommandInput placeholder="Поиск по букве или имени" />
          <CommandList className="max-h-52">
            <CommandEmpty>Колонка не найдена</CommandEmpty>
            {columns.map(({ name, label }) => (
              <CommandItem key={name} value={label} keywords={[name]} onSelect={() => {
                onSelect(name);
                setOpen(false);
              }}>
                <span className="truncate" title={label}>{label}</span>
                {value === name && <Check className="ml-auto size-4 shrink-0" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
