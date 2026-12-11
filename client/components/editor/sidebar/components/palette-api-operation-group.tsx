/** @fileoverview Раскрываемая категория методов OpenAPI с постраничным показом. */
import { useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import type { CollectionOperation } from '@shared/api-collections/types';
import { Button } from '@/components/ui/button';

/** Настройки одной группы в панели элементов. */
interface Props {
  /** Имя тега или подпись некатегоризированных операций. */
  name: string;
  /** Методы группы после фильтрации поиском. */
  operations: CollectionOperation[];
  /** При поиске результаты открываются сразу. */
  initiallyOpen: boolean;
  /** Штатная карточка метода, одинаковая для всех групп. */
  renderOperation: (operation: CollectionOperation) => ReactNode;
}

/**
 * Показывает часть группы только после раскрытия.
 * @param props - Методы и визуализация строк.
 * @returns Категория методов в палитре.
 */
export function PaletteApiOperationGroup({ name, operations, initiallyOpen, renderOperation }: Props) {
  const [expanded, setExpanded] = useState(initiallyOpen);
  const [limit, setLimit] = useState(30);
  return <section className="min-w-0 space-y-1">
    <button type="button" className="flex w-full items-center gap-1.5 rounded-md border px-2 py-1.5 text-left text-xs hover:bg-accent"
      aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      <ChevronRight className={`size-3.5 shrink-0 ${expanded ? 'rotate-90' : ''}`} aria-hidden />
      <span className="min-w-0 flex-1 break-words">{name}</span>
      <span className="text-muted-foreground">{operations.length}</span>
    </button>
    {expanded && <div className="space-y-1 pl-1">
      <ul className="space-y-1">{operations.slice(0, limit).map(renderOperation)}</ul>
      {operations.length > limit && <Button type="button" size="sm" variant="ghost" className="w-full text-xs"
        onClick={() => setLimit(limit + 30)}>Показать ещё</Button>}
    </div>}
  </section>;
}
