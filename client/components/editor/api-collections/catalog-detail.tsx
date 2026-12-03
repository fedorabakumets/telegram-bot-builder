/** @fileoverview Экран просмотра операций отдельной сохранённой API-коллекции. */
import { useLayoutEffect, useRef, useState } from 'react';
import type { CollectionDetail, CollectionOperation } from '@shared/api-collections/types';
import { CatalogReadError, collectionUrl, useCatalogQuery } from './catalog-request';
import { ImportPreview } from './import-preview';
import { VisibleFieldsPanel } from './visible-fields-panel';

/** Адрес коллекции внутри проекта. */
interface CollectionDetailPanelProps {
  /** Проект, в котором открыта коллекция. */
  projectId: number;
  /** Стабильный идентификатор коллекции. */
  collectionId: string;
}

/**
 * Выводит на экран проверенные сервером методы и адреса коллекции.
 * @param props - Адрес ресурса проекта.
 * @returns Карточка состава или состояние запроса.
 */
export function CollectionDetailPanel({ projectId, collectionId }: CollectionDetailPanelProps) {
  const query = useCatalogQuery<CollectionDetail>(collectionUrl(projectId, collectionId));
  const [selected, setSelected] = useState<CollectionOperation | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    if (!selected) trigger.current?.focus();
  }, [selected]);
  if (query.isError) return <CatalogReadError error={query.error} retry={() => void query.refetch()} />;
  if (!query.data) return <p role="status" className="text-sm text-muted-foreground">Загружаем операции…</p>;
  return <>
    <div hidden={!!selected}>
      <ImportPreview collection={query.data} onOperationSelect={(op, button) => { trigger.current = button; setSelected(op); }} />
    </div>
    {selected && <VisibleFieldsPanel key={selected.method + ' ' + selected.path} projectId={projectId}
      collection={query.data} operation={selected} onBack={() => setSelected(null)} />}
  </>;
}
