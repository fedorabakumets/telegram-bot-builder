/**
 * @fileoverview Компонент выбора пресета раскладки клавиатуры
 * @module components/editor/properties/components/keyboard/keyboard-preset-selector
 */

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getPresetByColumns, getKeyboardPresets } from '../../utils/keyboard-presets';

/** Свойства компонента KeyboardPresetSelector */
export interface KeyboardPresetSelectorProps {
  /** Текущее количество колонок */
  columns: number;
  /** Тип клавиатуры для ограничения доступной ширины. */
  keyboardType?: string;
  /** Обработчик изменения количества колонок */
  onColumnsChange: (columns: number) => void;
  /** Отключён ли селектор */
  disabled?: boolean;
}

/**
 * Компонент выбора пресета раскладки клавиатуры
 * Позволяет выбрать количество колонок из предустановленных вариантов.
 * @param props - Ширина, изменение и доступность выбора.
 * @returns Поле выбора количества колонок.
 */
export function KeyboardPresetSelector({
  columns,
  keyboardType,
  onColumnsChange,
  disabled,
}: KeyboardPresetSelectorProps) {
  const description = getPresetByColumns(columns, keyboardType)?.description;
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">Пресет раскладки</label>
      <Select
        value={columns.toString()}
        onValueChange={(value) => onColumnsChange(parseInt(value))}
        disabled={disabled}
      >
        <SelectTrigger aria-label="Количество колонок">
          <SelectValue placeholder="Выберите пресет" />
        </SelectTrigger>
        <SelectContent>
          {getKeyboardPresets(keyboardType).map((preset) => (
            <SelectItem key={preset.name} value={preset.columns.toString()}>
              {preset.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
    </div>
  );
}
