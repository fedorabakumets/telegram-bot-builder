/** @fileoverview Выбор параметра API-коллекции с пояснением до добавления в HTTP-запрос. */
import { useId } from 'react';
import type { OperationParameter } from '@shared/api-collections/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Имя параметра и доступная справка автора спецификации. */
export type HttpParameterChoice = Pick<OperationParameter, 'name' | 'title' | 'description'>;

/** Настройки списка параметров для одной секции HTTP-запроса. */
interface HttpParameterPickerProps {
  /** Доступное название списка, различающее query-параметры и заголовки. */
  label: string;
  /** Параметры, которые ещё можно добавить в этой секции. */
  choices: HttpParameterChoice[];
  /** Добавляет строку по точному имени выбранного параметра. */
  onAdd: (name: string) => void;
}

/**
 * Показывает техническое имя и пояснение в одном пункте списка.
 * @param props - Доступные параметры и обработчик выбора.
 * @returns Список для последовательного добавления параметров.
 */
export function HttpParameterPicker({ label, choices, onAdd }: HttpParameterPickerProps) {
  const id = useId();
  return <Select value="" onValueChange={onAdd}>
    <SelectTrigger aria-label={label} className="h-7 w-full min-w-0 px-2 text-xs">
      <SelectValue placeholder="Добавить из коллекции…" />
    </SelectTrigger>
    <SelectContent align="end" collisionPadding={8}
      className="w-[max(20rem,var(--radix-select-trigger-width))] max-w-[var(--radix-select-content-available-width)] max-h-[min(24rem,var(--radix-select-content-available-height))]">
      {choices.map(({ name, title, description }, index) => {
        const caption = title?.trim();
        const note = description?.trim() || (caption !== name && caption);
        const itemId = id + '-' + index;
        return <SelectItem key={name} value={name} textValue={name} aria-labelledby={itemId}
          aria-describedby={note ? itemId + '-note' : undefined}
          className="cursor-pointer items-start px-2 py-2 text-left [overflow-wrap:anywhere]">
          <span id={itemId} className="block font-mono text-xs font-medium leading-4">{name}</span>
          {note && <span id={itemId + '-note'} className="mt-0.5 block whitespace-normal text-xs leading-4 text-muted-foreground">{note}</span>}
        </SelectItem>;
      })}
    </SelectContent>
  </Select>;
}
