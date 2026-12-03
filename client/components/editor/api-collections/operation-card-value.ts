/** @fileoverview Предпросмотр всех настроенных query-полей коллекционного запроса на холсте. */
import type { Node } from '@shared/schema';
import { projectHttpRequestUrl } from '../properties/components/configuration/http-request-url-query';
import { mergeOmittedParameterRows } from './http-omitted-order';
import { operationCardParameterLabel, type QueryParameterHint } from './operation-card-fields';

/** Форматтер читает query из адреса и штатной таблицы параметров. */
type CardData = Pick<Node['data'], 'httpCollectionOperation' | 'httpRequestQueryParams' | 'httpRequestPreviewParameter'
  | 'httpRequestAuthQueryName' | 'httpRequestOmittedParameters' | 'httpRequestUrl'>;

/** Подпись и текущее значение строки на карточке. */
interface PreviewParameter {
  /** Видимая подпись. */
  label: string;
  /** Видимое значение или состояние. */
  value: string;
  /** Для отключённого поля карточка показывает только состояние передачи. */
  omitted?: true;
}

/**
 * Формирует значения прямо из текущих настроек ноды, включая поля старых сохранённых операций.
 * @param data - Снимок операции, режим видимости и редактируемые поля.
 * @returns Параметры в порядке строк редактора с учётом выбранного поля карточки.
 */
export function getOperationPreviewParameters(data: CardData): PreviewParameter[] {
  const source = data.httpCollectionOperation;
  if (!source) return [];
  const { rows } = projectHttpRequestUrl(data.httpRequestUrl ?? '', data.httpRequestQueryParams ?? '');
  const fields = new Map(rows.map(({ key, value }) => [key, value] as const));
  const omitted = (data.httpRequestOmittedParameters ?? []).filter(entry => entry.in === 'query');
  const names = mergeOmittedParameterRows(rows.map(row => row.key), omitted,
    entry => fields.has(entry.name) ? '' : entry.name);
  const hints = new Map<string, QueryParameterHint>();
  for (const field of source.cardParameters ?? []) hints.set(field.name, field);
  for (const field of source.queryParameterHints ?? []) hints.set(field.name, field);
  const result: PreviewParameter[] = [];
  for (const name of new Set(names)) {
    if (!name.trim()) continue;
    const field = hints.get(name) ?? { name };
    const label = operationCardParameterLabel(field);
    const value = fields.get(name);
    const row: PreviewParameter = value === undefined
      ? { label, value: 'Не передаётся', omitted: true }
      : { label, value: value.trim() ? value : 'не задано' };
    if (name === data.httpRequestPreviewParameter) result.unshift(row);
    else result.push(row);
  }
  return result;
}
