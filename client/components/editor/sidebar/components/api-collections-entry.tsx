/** @fileoverview Раскрываемая группа коллекций проекта в панели элементов редактора. */
import { lazy, Suspense, useId, useRef, useState } from 'react';
import { ChevronDown, Library, Settings2, Upload } from 'lucide-react';
import type { ComponentDefinition, Node } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { PaletteApiCollectionList } from './palette-api-collection-list';

/** Загружает средства импорта только при открытии диалога. */
const Catalog = lazy(() => import('@/components/editor/api-collections/catalog')
  .then(({ ApiCollectionsCatalog }) => ({ default: ApiCollectionsCatalog })));

/** Контекст текущей палитры и добавления HTTP-ноды. */
export interface ApiCollectionsEntryProps {
  /** Идентификатор проекта, открытого на холсте. */
  projectId: number;
  /** Активный лист для отмены незавершённого добавления после перехода. */
  activeSheetId?: string;
  /** Добавляет подготовленный компонент штатным действием редактора. */
  onComponentAdd?: (component: ComponentDefinition, position?: Node['position']) => void;
}

/**
 * Раскрывает коллекции внутри панели и открывает диалог импорта или управления.
 * @param props - Проект и действия текущего листа.
 * @returns Группа палитры с коллекциями и операциями.
 */
export function ApiCollectionsEntry(props: ApiCollectionsEntryProps) {
  const [expanded, setExpanded] = useState(false);
  const [screen, setScreen] = useState<'list' | 'import' | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const regionId = useId();

  /**
   * Возвращает фокус на кнопку, которая открыла диалог.
   * @param next - Следующее состояние диалога.
   */
  function changeOpen(next: boolean) {
    if (next) return;
    setScreen(null);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  return (
    <section aria-label="API-коллекции" className="min-w-0 space-y-1">
      <Button type="button" variant="outline" size="sm" className="w-full justify-start gap-2"
        data-testid="palette-api-collections" aria-expanded={expanded} aria-controls={regionId}
        onClick={() => setExpanded(!expanded)}>
        <Library aria-hidden="true" /> API-коллекции
        <ChevronDown className={`ml-auto text-muted-foreground ${expanded ? '' : '-rotate-90'}`} aria-hidden="true" />
      </Button>
      {expanded && <div id={regionId} className="space-y-2 border-l pl-1.5 sm:pl-2">
        <div className="flex flex-wrap items-center gap-1">
          <Button type="button" size="sm" variant="ghost" aria-haspopup="dialog" className="h-7 px-1.5 text-xs"
            onClick={event => { trigger.current = event.currentTarget; setScreen('import'); }}>
            <Upload aria-hidden="true" /> Загрузить OpenAPI
          </Button>
          <Button type="button" size="sm" variant="ghost" aria-haspopup="dialog" className="h-7 px-1.5 text-xs"
            onClick={event => { trigger.current = event.currentTarget; setScreen('list'); }}>
            <Settings2 aria-hidden="true" /> Управление
          </Button>
        </div>
        <PaletteApiCollectionList {...props} />
      </div>}
      {screen && <Suspense fallback={<p role="status" className="text-xs text-muted-foreground">Открываем каталог…</p>}>
        <Catalog projectId={props.projectId} initialScreen={screen} open onOpenChange={changeOpen} />
      </Suspense>}
    </section>
  );
}
