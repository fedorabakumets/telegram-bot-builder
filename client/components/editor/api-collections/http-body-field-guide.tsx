/** @fileoverview Справка по JSON-полям коллекционной HTTP-ноды рядом с редактором тела запроса. */
import { useMemo } from 'react';
import type { OperationBodyField, OperationRequiredRule } from '@shared/api-collections/types';
import { bodyFieldRequirements } from './body-field-requirements';

/** Текущее содержимое редактора и описания полей из API-коллекции. */
interface HttpBodyFieldGuideProps {
  /** Исходный текст тела с возможными переменными бота. */
  body: string;
  /** Редактируемые поля верхнего уровня. */
  fields: OperationBodyField[];
  /** Условия обязательности полей из схемы операции. */
  rules?: OperationRequiredRule[];
  /** Описание всего тела из OpenAPI. */
  description?: string;
}

/**
 * Показывает названия, справку и обязательность полей с учётом введённого JSON.
 * @param props - Метаданные операции и текущий текст тела.
 * @returns Раскрываемая справка или null, если схема не содержит описания.
 */
export function HttpBodyFieldGuide({ body, fields, rules, description }: HttpBodyFieldGuideProps) {
  const { requirements, missing } = useMemo(() => bodyFieldRequirements(body, fields, rules ?? []), [body, fields, rules]);
  if (!fields.length && !description) return null;
  return <details open className="mt-2 text-xs">
    <summary className="cursor-pointer rounded-sm py-1 font-medium text-foreground focus-visible:outline-ring">
      Поля JSON по схеме
    </summary>
    {description && <p className="mt-1 whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">{description}</p>}
    {fields.length > 0 && <ul aria-label="Поля тела запроса" className="mt-1 max-h-64 space-y-0 overflow-y-auto divide-y divide-border">
      {fields.map(field => {
        const state = requirements.get(field.name);
        const required = field.required || state?.required;
        const label = required ? 'Обязательно' : state?.pending ? 'По условию' : 'Необязательно';
        const absent = required && missing(field.name);
        return <li key={field.name} className="min-w-0 space-y-1 py-2 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="font-medium text-foreground"><code>{field.name}</code>
              {required && <span aria-hidden="true" className="ml-0.5 text-destructive">*</span>}
            </span>
            <span className="text-muted-foreground">{field.type}</span>
            <span className={absent ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground'}>
              {label}{absent && ' · отсутствует в JSON'}
            </span>
          </div>
          {field.title && field.title !== field.name && <p className="text-foreground">{field.title}</p>}
          {field.description && <p className="whitespace-pre-line text-muted-foreground">{field.description}</p>}
          {!field.required && state && [...state.reasons].map(text => <p key={text} className="text-muted-foreground">{text}</p>)}
        </li>;
      })}
    </ul>}
  </details>;
}
