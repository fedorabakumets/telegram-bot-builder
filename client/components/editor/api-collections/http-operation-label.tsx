/** @fileoverview Подписи снимка операции API-коллекции на карточке и в свойствах запроса. */
import { Globe } from 'lucide-react';
import type { Node } from '@shared/schema';
import { getOperationPreviewParameters } from './operation-card-value';

/** У сохранённой операции отображаются только данные из описания API. */
interface OperationLabelProps {
  /** Снимок операции в момент добавления HTTP-ноды на лист. */
  operation: NonNullable<Node['data']['httpCollectionOperation']>;
}

/**
 * Показывает вид блока и название действия, заданное автором коллекции.
 * @param props - Снимок выбранной операции.
 * @returns Постоянная подпись карточки на холсте.
 */
function HttpOperationTitle({ operation }: OperationLabelProps) {
  const title = operation.summary?.trim() || operation.operationId?.trim() || `${operation.method} ${operation.path}`;
  return <h3 className="pr-1 text-base font-semibold leading-5 text-foreground">
    <span className="whitespace-nowrap text-cyan-700 dark:text-cyan-300">API-запрос</span>{' · '}{title}
  </h3>;
}

/**
 * Показывает коллекцию и адрес в исходной схеме независимо от заполненных параметров ноды.
 * @param props - Снимок исходной операции.
 * @returns Название коллекции, метод и шаблон пути.
 */
export function HttpOperationSource({ operation }: OperationLabelProps) {
  return <p className="min-w-0 text-sm leading-5 text-muted-foreground [overflow-wrap:anywhere]">
    <span className="font-medium">{operation.collectionTitle}</span>{' · '}
    <span className="font-mono">{operation.method} {operation.path}</span>
  </p>;
}

/**
 * Находит переменную, в которую генератор записывает обычный ответ или массив пакетных результатов.
 * @param data - Настройки HTTP-ноды на холсте.
 * @returns Подпись и имя переменной либо null при явно пустом имени.
 */
export function httpResultTarget(data: Node['data']) {
  if (data.httpRequestBatchEnabled) {
    const name = data.httpRequestBatchResultVariable;
    return typeof name === 'string' && name ? { label: 'Результаты →', name } : null;
  }
  const name = typeof data.httpRequestResponseVariable === 'string' ? data.httpRequestResponseVariable : 'response';
  return name ? { label: 'Данные от API →', name } : null;
}

/**
 * Показывает операцию, источник, настроенные query-параметры и переменную ответа на холсте.
 * @param props - Данные HTTP-ноды с сохранённой операцией коллекции.
 * @returns Содержимое обычной или обзорной карточки.
 */
export function HttpOperationCard({ data }: { /** Данные ноды на активном листе. */ data: Node['data'] }) {
  const operation = data.httpCollectionOperation;
  if (!operation) return null;
  const parameters = getOperationPreviewParameters(data);
  const result = httpResultTarget(data);
  return <div data-collection-operation-card
    className="grid min-w-0 grid-cols-[1rem_minmax(0,1fr)] items-start gap-x-2 gap-y-1 whitespace-normal [overflow-wrap:anywhere]">
    <Globe aria-hidden="true" size={16} className="mt-0.5 text-cyan-700 dark:text-cyan-300" />
    <HttpOperationTitle operation={operation} />
    <div className="col-start-2"><HttpOperationSource operation={operation} /></div>
    {parameters.map((parameter, index) => <p key={index} data-operation-query-row
      className="col-start-2 line-clamp-3 min-w-0 text-sm leading-5 text-foreground">
      <span className="text-muted-foreground">{parameter.label}: </span>
      <span className={parameter.omitted ? 'text-muted-foreground' : 'whitespace-pre-wrap'}>{parameter.value}</span>
    </p>)}
    {result && <p className="col-start-2 text-sm leading-5">
      <span className="text-muted-foreground">{result.label} </span>
      <span className="font-mono text-cyan-700 dark:text-cyan-300">{`{${result.name}}`}</span>
    </p>}
  </div>;
}
