/** @fileoverview Выбор перехода цикла с поиском по ID, содержимому узла и листу. */
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Node } from '@shared/schema';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { formatNodeDisplay } from '../../utils/node-formatters';

interface LoopTargetProps {
  /** Название выхода */
  label: string;
  /** Назначение перехода */
  hint: string;
  /** Текущая цель */
  value: string;
  /** Узлы всех листов без самого цикла */
  targets: Array<{ node: Node; sheetName: string }>;
  /** Сохранение выбранного ID */
  onChange: (id: string) => void;
}

/**
 * Показывает список с поиском при открытии поля перехода.
 * @param props - Настройки выхода и доступные узлы
 * @returns Поле выбора цели
 */
export function LoopTarget({ label, hint, value, targets, onChange }: LoopTargetProps) {
  const [open, setOpen] = useState(false);
  const selected = targets.find(({ node }) => node.id === value);
  /** Сохраняет только подтверждённую цель, не записывая строку поиска в проект. */
  function select(id: string) {
    onChange(id);
    setOpen(false);
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <div className="text-xs font-medium">{label}</div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" aria-label={label} className="flex h-8 w-full items-center justify-between gap-2 rounded-md border border-input px-3 text-xs">
            <span className="truncate">{selected ? formatNodeDisplay(selected.node, selected.sheetName) : value || 'Выберите узел…'}</span>
            <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <Command>
            <CommandInput placeholder="Поиск по ID, тексту или листу" />
            <CommandList className="max-h-48">
              <CommandEmpty>Узел не найден</CommandEmpty>
              <CommandItem value="Без перехода" onSelect={() => select('')}>Без перехода</CommandItem>
              {targets.map(({ node, sheetName }) => {
                const title = formatNodeDisplay(node, sheetName);
                return (
                  <CommandItem key={node.id} value={node.id} keywords={[title]} onSelect={() => select(node.id)}>
                    <span className="truncate text-xs" title={title}>{title}</span>
                  </CommandItem>
                );
              })}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <p className="text-[10px] text-muted-foreground">{hint}</p>
    </div>
  );
}
