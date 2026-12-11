/** @fileoverview Подписи параметров из OpenAPI для карточки операции. */
import type { OperationTemplate } from '@shared/api-collections/types';

/** Метаданные query-параметра из снимка операции. */
export interface QueryParameterHint {
  /** Точное имя в запросе. */
  name: string;
  /** Короткая подпись из схемы. */
  title?: string;
  /** Признак чувствительного поля в исходной схеме OpenAPI. */
  sensitive?: boolean;
}

/**
 * Собирает дополнительные сведения из спецификации для снимка операции.
 * @param operation - Описание выбранной операции.
 * @returns Метаданные query-параметров.
 */
export function queryParameterHints(operation: OperationTemplate): QueryParameterHint[] {
  return operation.parameters.filter(field => field.in === 'query' && (field.title || field.sensitive))
    .map(({ name, title, sensitive }) => ({ name, ...(title && { title }), ...(sensitive && { sensitive: true }) }));
}

/** Возвращает заголовок из OpenAPI, русскую подпись номера разъёма либо точное имя параметра. */
export function operationCardParameterLabel(field: QueryParameterHint): string {
  return field.title?.trim() || (/^(?:connector(?:_?id)?|коннектор)$/iu.test(field.name) ? 'Коннектор' : field.name);
}
