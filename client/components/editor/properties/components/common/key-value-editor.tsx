/**
 * @fileoverview Переиспользуемый редактор пар ключ-значение
 * @module components/editor/properties/components/common/key-value-editor
 */
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { nanoid } from 'nanoid';
import { KeyValueRow } from './key-value-row';
import type { HttpParameterHint } from './http-parameter-note';
import type { Variable } from '../../../inline-rich/types';

/** Пара ключ-значение */
export interface KeyValuePair {
  /** Уникальный идентификатор пары */
  id: string;
  /** Ключ */
  key: string;
  /** Значение */
  value: string;
}

/** Пропсы компонента редактора пар ключ-значение */
interface KeyValueEditorProps {
  /** Список пар */
  pairs: KeyValuePair[];
  /** При переданном списке справа от значения доступен выбор переменной. */
  textVariables?: Variable[];
  /** Позволяет разворачивать свободный текст в строках query. */
  expandableValues?: boolean;
  /** Обработчик изменения списка */
  onChange: (pairs: KeyValuePair[], editedValueId?: string) => void;
  /** Плейсхолдер для поля ключа */
  keyPlaceholder?: string;
  /** Плейсхолдер для поля значения */
  valuePlaceholder?: string;
  /** Находит видимое пояснение и обязательность для имени параметра. */
  getHint?: (key: string) => HttpParameterHint | undefined;
  /** Отличает постоянные строки схемы, в том числе ранее сохранённую пустую пару. */
  fixedRow?: (id: string) => 'initial' | 'saved-empty' | undefined;
  /** Отличает передаваемую пустую строку от отсутствующего параметра. */
  isStoredEmpty?: (id: string) => boolean;
  /** Отмечает оставленную в форме строку, которую запрос пропускает. */
  isOmitted?: (id: string) => boolean;
  /** Отключает передачу параметра и оставляет его строку в редакторе. */
  onOmit?: (row: KeyValuePair) => void;
}

/**
 * Конвертирует массив пар в JSON строку
 * @param pairs - массив пар ключ-значение
 * @returns JSON строка
 */
export function pairsToJson(pairs: ReadonlyArray<Pick<KeyValuePair, 'key' | 'value'>>): string {
  if (!pairs.length) return '';
  return JSON.stringify(pairs.map(({ key, value }) => ({ key, value })));
}

/**
 * Отображает значения старых проектов в редактируемом формате HTTP-параметров.
 * @param value - Параметр из сохранённого массива или словаря.
 * @returns Строка параметра, включая JSON для сложных значений.
 */
function parameterText(value: unknown): string {
  return value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
}

/**
 * Конвертирует JSON строку в массив пар
 * @param json - JSON строка
 * @returns массив пар ключ-значение
 */
export function jsonToPairs(json: string): KeyValuePair[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => ({
        id: Date.now().toString() + Math.random(),
        key: item.key || '',
        value: parameterText(item.value),
      }));
    }
    if (typeof parsed === 'object' && parsed !== null) {
      return Object.entries(parsed).map(([key, value]) => ({
        id: Date.now().toString() + Math.random(),
        key,
        value: value === null ? 'null' : parameterText(value),
      }));
    }
  } catch {
    // невалидный JSON
  }
  return [];
}

/**
 * Компонент редактора пар ключ-значение
 * @param props - свойства компонента
 * @returns JSX элемент
 */
export function KeyValueEditor({
  pairs,
  textVariables,
  expandableValues,
  onChange,
  keyPlaceholder = 'Ключ',
  valuePlaceholder = 'Значение',
  getHint,
  fixedRow,
  isStoredEmpty,
  isOmitted,
  onOmit,
}: KeyValueEditorProps) {
  /** Обновляет поле пары по id */
  const update = (id: string, field: 'key' | 'value', val: string) => {
    onChange(pairs.map((p) => (p.id === id ? { ...p, [field]: val } : p)), field === 'value' ? id : undefined);
  };

  /** Удаляет пару по id */
  const remove = (id: string) => {
    onChange(pairs.filter((p) => p.id !== id));
  };

  /** Добавляет новую пустую пару */
  const add = () => {
    onChange([...pairs, { id: nanoid(), key: '', value: '' }]);
  };

  return (
    <div className="space-y-1.5">
      {pairs.map((pair) => <KeyValueRow key={pair.id} pair={pair} hint={getHint?.(pair.key)} fixed={fixedRow?.(pair.id)}
        textVariables={textVariables} expandableValue={expandableValues}
        storedEmpty={isStoredEmpty?.(pair.id)}
        omitted={isOmitted?.(pair.id)}
        onOmit={onOmit && (() => onOmit(pair))}
        keyPlaceholder={keyPlaceholder} valuePlaceholder={valuePlaceholder}
        onChange={(field, value) => update(pair.id, field, value)} onRemove={() => remove(pair.id)} />)}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 text-xs text-muted-foreground w-full justify-start gap-1.5 px-1"
        onClick={add}
      >
        <Plus className="h-3.5 w-3.5" />
        Добавить параметр
      </Button>
    </div>
  );
}
