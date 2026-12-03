/** @fileoverview Лёгкое обозначение узла на обзорном масштабе без медиа и вложенных превью. */
import type { Node } from '@/types/bot';
import { getNodeName } from '../../shared/node-registry';
import { HttpOperationCard } from '../../api-collections/http-operation-label';

/** Минимальный контекст для обозначения типа и идентификатора на схеме. */
interface CanvasNodeOverviewProps {
  /** Узел, данные которого не изменяются обзорным представлением. */ node: Node;
}

/**
 * Показывает только подписи, не монтируя изображения, порты и подробные компоненты.
 * @param props - Узел существующей схемы.
 * @returns Две подписи внутри общего контейнера карточки.
 */
export function CanvasNodeOverview({ node }: CanvasNodeOverviewProps) {
  if (node.type === 'http_request' && node.data.httpCollectionOperation) {
    return <HttpOperationCard data={node.data} />;
  }
  return <>
    <div className="truncate text-sm font-semibold leading-tight">{getNodeName(node.type)}</div>
    <div className="mt-1 truncate text-xs text-muted-foreground">{node.id}</div>
  </>;
}
