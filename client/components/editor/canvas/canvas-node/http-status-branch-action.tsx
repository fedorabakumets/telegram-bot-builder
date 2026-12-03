/** @fileoverview Быстрое ветвление по HTTP-статусу рядом с выходным портом выбранного запроса. */
import { GitBranch } from 'lucide-react';
import type { Node } from '@/types/bot';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { findHttpStatusCondition } from '../../api-collections/http-status-branch';
import { useOperationGuide } from '../../api-collections/use-operation-guide';

/** Открывает связанное условие или создаёт его для переданного запроса. */
export type HttpStatusBranchAction = (source: Node, statuses: readonly string[]) => void;

/** Окружение действия на выбранной ноде. */
interface HttpStatusBranchButtonProps {
  /** Открытый проект для загрузки справки операции. */
  projectId?: number;
  /** Выбранная нода одиночного HTTP-запроса. */
  source: Node;
  /** Ноды текущего проекта, включая целевые условия на других листах. */
  nodes: readonly Node[];
  /** Единое действие с панелью свойств. */
  onBranch: HttpStatusBranchAction;
}

/**
 * Показывает доступную с клавиатуры команду, оставляя порт свободным для перетаскивания связи.
 * @param props - Выбранный запрос, контекст проекта и действие редактора.
 * @returns Кнопка у нижней стороны выхода «Далее».
 */
export function HttpStatusBranchButton({ projectId, source, nodes, onBranch }: HttpStatusBranchButtonProps) {
  const linked = findHttpStatusCondition(source, nodes);
  const { guide, unavailable } = useOperationGuide(projectId, linked ? undefined : source.data.httpCollectionOperation);
  const waiting = !!(!linked && projectId && source.data.httpCollectionOperation && !guide && !unavailable);
  const label = linked ? 'Открыть условие по коду' : 'Разветвить по коду ответа';
  return <Tooltip>
    <TooltipTrigger asChild>
      <button type="button" aria-label={label} aria-disabled={waiting || undefined} aria-busy={waiting || undefined}
        className="absolute left-full top-1/2 z-20 ml-1 mt-3 flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground shadow-sm hover:border-cyan-500 hover:text-cyan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-60 dark:hover:text-cyan-300"
        onPointerDown={event => event.stopPropagation()} onMouseDown={event => event.stopPropagation()}
        onTouchStart={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}
        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') event.stopPropagation(); }}
        onKeyUp={event => { if (event.key === 'Enter' || event.key === ' ') event.stopPropagation(); }}
        onClick={event => {
          event.stopPropagation();
          if (!waiting) onBranch(source, guide?.responseStatuses ?? []);
        }}>
        <GitBranch aria-hidden="true" size={16} />
      </button>
    </TooltipTrigger>
    <TooltipContent side="bottom">{waiting ? 'Загружаем коды ответов из коллекции…' : label}</TooltipContent>
  </Tooltip>;
}
