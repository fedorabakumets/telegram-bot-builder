/**
 * @fileoverview Поля форматирования массива объектов в текст сообщения.
 */

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { Assignment } from './assignment-row';

/** Настройки форматирования выбранного массива. */
interface JsonFormatFieldsProps {
  /** Присваивание с шаблоном и необязательным полем сортировки. */
  assignment: Assignment;
  /** Передаёт новое значение поля в редактор ноды. */
  onChange: (id: string, field: string, val: string) => void;
}

/**
 * Позволяет задать шаблон одного элемента и порядок вывода строк.
 * @param props - Текущее присваивание и обработчик изменения полей.
 * @returns Поля шаблона и сортировки с подсказками.
 */
export function JsonFormatFields({ assignment, onChange }: JsonFormatFieldsProps) {
  return (
    <div className="min-w-0 space-y-2 text-xs">
      <p className="text-muted-foreground">
        Выберите переменную с массивом. Готовый текст заменит массив в этой же переменной.
      </p>
      <label className="block space-y-1">
        <span>Шаблон одного элемента</span>
        <Textarea
          rows={2}
          className="min-h-14 resize-y text-xs"
          placeholder="👤 {item.name} — возраст {item.age}"
          value={assignment.value}
          onChange={(event) => onChange(assignment.id, 'value', event.target.value)}
        />
      </label>
      <p className="text-muted-foreground">
        В <code>{'{item.name}'}</code> замените <code>name</code> на имя столбца.
        Чтобы каждый элемент начинался с новой строки, нажмите Enter в конце шаблона.
      </p>
      <label className="block space-y-1">
        <span>Числовое поле для сортировки по убыванию</span>
        <Input
          className="h-7 text-xs"
          placeholder="Например, age"
          value={assignment.lookupField ?? ''}
          onChange={(event) => onChange(assignment.id, 'lookupField', event.target.value)}
        />
      </label>
      <p className="text-muted-foreground">Оставьте поле пустым, чтобы сохранить порядок массива.</p>
    </div>
  );
}
