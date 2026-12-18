/** @fileoverview Привязка ветвей существующего условия к документации ответов исходного HTTP-запроса. */
import type { OperationTemplate } from '@shared/api-collections/types';
import type { Node } from '@shared/schema';
import type { ConditionBranch } from '@shared/types/condition-node';

/** Подпись служебного статуса, который HTTP-нода записывает до получения ответа. */
export const HTTP_NO_RESPONSE_DESCRIPTION = 'Нет ответа от API';

/** Операция из коллекции, выбранная в настройках запроса. */
type Source = NonNullable<Node['data']['httpCollectionOperation']>;
/** Индекс переходов по целевой ноде и имени переменной. Неоднозначный источник помечен null. */
type SourceIndex = Map<string, Map<string, Source | null>>;
/** Индекс используется всеми карточками до следующего изменения массива узлов. */
const sourceIndexes = new WeakMap<readonly Node[], SourceIndex>();

/**
 * Проверяет, что оба входящих запроса ссылаются на одну операцию одной коллекции.
 * @param left - Операция первого запроса.
 * @param right - Операция второго запроса.
 * @returns Совпадение источников с учётом старых проектов с привязкой по названию.
 */
function sameOperation(left: Source, right: Source) {
  const sameCollection = left.collectionId || right.collectionId
    ? left.collectionId === right.collectionId : left.collectionTitle === right.collectionTitle;
  return sameCollection && left.path === right.path && left.method === right.method;
}

/**
 * Находит операции, из которых в условия поступают переменные с кодом ответа.
 * @param nodes - Единый снимок узлов всех листов.
 * @returns Индекс источников для этого снимка.
 */
function statusSources(nodes: readonly Node[]): SourceIndex {
  const cached = sourceIndexes.get(nodes);
  if (cached) return cached;
  const index: SourceIndex = new Map();
  for (const { type, data } of nodes) {
    const variable = data.httpRequestStatusVariable;
    if (type !== 'http_request' || data.httpRequestBatchEnabled || !variable?.trim()) continue;
    const targets = data.httpRequestRoutingMode === 'success_error'
      ? [data.autoTransitionTo, data.httpRequestErrorTarget] : [data.autoTransitionTo];
    const current = data.httpCollectionOperation ?? null;
    for (const id of targets) {
      const target = id?.trim();
      if (!target) continue;
      const sources = index.get(target) ?? new Map<string, Source | null>();
      const previous = sources.get(variable);
      if (previous === undefined) sources.set(variable, current);
      else if (previous && (!current || !sameOperation(previous, current))) sources.set(variable, null);
      index.set(target, sources);
    }
  }
  sourceIndexes.set(nodes, index);
  return index;
}

/**
 * Определяет единственную коллекцию и операцию, объясняющую статус в условии.
 * @param condition - Узел, для которого отображаются ветви.
 * @param nodes - Узлы всех доступных листов проекта.
 * @returns Метаданные операции при однозначной связи.
 */
export function findHttpStatusGuideSource(condition: Node, nodes: readonly Node[]): Source | undefined {
  if (condition.type !== 'condition' || !condition.data.variable) return undefined;
  return statusSources(nodes).get(condition.id)?.get(condition.data.variable) ?? undefined;
}

/**
 * Сопоставляет действительное условие ветки с текстом ответа из спецификации операции.
 * @param branch - Оператор и значение сравнения из редактируемой ветки.
 * @param guide - Объявленные статусы и описания выбранной операции.
 * @returns Код и описание подходящей записи либо undefined, если подсказка отсутствует.
 */
export function httpBranchResponseHint(branch: Pick<ConditionBranch, 'operator' | 'value'> & Partial<Pick<ConditionBranch, 'id'>>,
  guide?: Pick<OperationTemplate, 'responseDescriptions' | 'responseStatuses'> | null) {
  if (branch.id === 'status_0' && branch.operator === 'equals' && branch.value === '0') {
    return { code: '0', description: HTTP_NO_RESPONSE_DESCRIPTION };
  }
  const descriptions = guide?.responseDescriptions;
  if (!descriptions) return undefined;
  let key: string, code: string;
  if (branch.operator === 'else') {
    key = 'default';
    code = 'Иначе';
  } else if (branch.operator === 'starts_with' && /^[1-5]$/.test(branch.value)) {
    key = code = branch.value + 'XX';
  } else if (branch.operator === 'equals' && /^[1-5]\d{2}$/.test(branch.value)) {
    code = branch.value;
    const exact = Object.prototype.hasOwnProperty.call(descriptions, code) || guide?.responseStatuses?.includes(code);
    key = exact ? code : code[0] + 'XX';
  } else return undefined;
  const description = descriptions[key]?.trim();
  if (description) return { code, description };
  return undefined;
}
