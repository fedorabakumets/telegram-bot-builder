/** @fileoverview Предпросмотр содержимого коллекции при выборе файла и в каталоге проекта. */
import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { ChevronRight } from 'lucide-react';
import type { CollectionDetail, CollectionOperation } from '@shared/api-collections/types';

/** Открытые сведения, общие для сохранённой коллекции и файла в памяти. */
type PreviewData = Pick<CollectionDetail,
  'title' | 'openapiVersion' | 'apiVersion' | 'operationCount' | 'operations' | 'servers' | 'warnings'>;

/** Свойства просмотра файла либо сохранённой коллекции. */
interface PreviewProps {
  /** Метаданные коллекции и операции в пределах того же проекта. */
  collection: PreviewData;
  /** Дополнительная подпись раздела, если её нет в родительском диалоге. */
  heading?: string;
  /** Открывает настройки сохранённой операции и запоминает кнопку для возврата фокуса. */
  onOperationSelect?: (operation: CollectionOperation, button: HTMLButtonElement) => void;
}

/**
 * Показывает адреса как текст, предупреждения и полный список операций с поиском.
 * @param props - Разобранные данные и подпись раздела.
 * @returns Содержимое предпросмотра.
 */
export function ImportPreview({ collection, heading, onOperationSelect }: PreviewProps) {
  const searchId = useId();
  const [filter, setFilter] = useState('');
  const query = filter.trim().toLowerCase();
  const operations = collection.operations.filter(({ method, path, operationId, summary }) =>
    [method, path, operationId, summary].join(' ').toLowerCase().includes(query));
  return <section aria-label={heading ?? collection.title} className="min-w-0 space-y-3">
    {heading && <h3 className="text-sm font-semibold">{heading}</h3>}
    <div className="space-y-1">
      <h4 className="break-words text-base font-semibold">{collection.title}</h4>
      <p className="break-words text-sm text-muted-foreground">
        Версия API {collection.apiVersion} · OpenAPI {collection.openapiVersion}
      </p>
    </div>
    {collection.servers.length > 0 && <div>
      <p className="text-xs font-medium text-muted-foreground">Адреса серверов</p>
      <ul className="space-y-1">{collection.servers.map((url, index) =>
        <li key={index} className="break-all font-mono text-xs">{url}</li>)}</ul>
    </div>}
    {collection.warnings.length > 0 && <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Ограничения схемы ({collection.warnings.length})</summary>
      <ul className="mt-2 list-disc space-y-1 pl-4">{collection.warnings.map((warning, index) =>
        <li key={index} className="break-words">{warning}</li>)}</ul>
    </details>}
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold">Операции ({collection.operationCount})</h4>
        <label htmlFor={searchId} className="sr-only">Поиск операций</label>
      </div>
      <Input id={searchId} type="search" value={filter} onChange={event => setFilter(event.target.value)}
        placeholder="Найти по названию, методу или пути" />
      {operations.length === 0 && <p role="status" className="text-sm text-muted-foreground">Совпадений нет.</p>}
      {operations.length > 0 && <ul aria-label="Операции коллекции" tabIndex={0}
        className="max-h-64 divide-y overflow-y-auto rounded-md border focus-visible:outline-ring">
        {operations.map(op => {
          const details = <span className="block min-w-0">
            <span className="flex items-baseline gap-2 font-mono text-xs">
              <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-semibold">{op.method}</span>
              <span className="min-w-0 break-all">{op.path}</span>
            </span>
            {op.operationId && <span className="mt-1 block break-all font-mono text-xs text-muted-foreground">{op.operationId}</span>}
            {op.summary && <span className="mt-1 block break-words text-sm">{op.summary}</span>}
          </span>;
          return <li key={op.method + ' ' + op.path} className="min-w-0">
            {onOperationSelect ? <button type="button" aria-label={`Настроить поля ${op.method} ${op.path}`}
              onClick={event => onOperationSelect(op, event.currentTarget)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-accent focus-visible:outline-ring focus-visible:outline-offset-[-2px]">
              {details}<ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </button> : <div className="px-3 py-2">{details}</div>}
          </li>;
        })}
      </ul>}
    </div>
  </section>;
}
