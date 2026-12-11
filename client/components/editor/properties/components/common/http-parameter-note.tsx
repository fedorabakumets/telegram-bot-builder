/** @fileoverview Видимая документация параметра OpenAPI в форме HTTP-запроса. */
import type { OperationParameter } from '@shared/api-collections/types';

/** Описание для строки формы без значений пользователя. */
export type HttpParameterHint = Pick<OperationParameter, 'name' | 'required' | 'title' | 'description' | 'type' | 'enumValues'>;

/** Данные пояснения ввода. */
interface HttpParameterNoteProps {
  /** Имя, обязательность и пояснение из спецификации. */
  parameter: HttpParameterHint;
  /** Идентификатор пояснения для aria-describedby поля ввода. */
  id?: string;
  /** Показывает имя и обязательность для параметра внутри шаблона URL. */
  showName?: boolean;
}

/**
 * Выводит пояснение автора схемы как обычный текст, а под URL также имя параметра.
 * @param props - Метаданные параметра и режим подписи.
 * @returns Пояснение либо пустое представление при отсутствии сведений.
 */
export function HttpParameterNote({ parameter, id, showName = false }: HttpParameterNoteProps) {
  const description = parameter.description?.trim();
  if (!showName && !description) return null;
  return <div id={id} className="space-y-0.5 text-xs leading-4 text-muted-foreground [overflow-wrap:anywhere]">
    {showName && <p><span className="font-mono font-medium text-foreground">{parameter.name}</span>
      {parameter.required && <span> <span aria-hidden="true" className="text-destructive">*</span> Обязательно</span>}
    </p>}
    {description && <p className="whitespace-pre-line">{description}</p>}
  </div>;
}
