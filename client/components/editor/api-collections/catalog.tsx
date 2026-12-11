/** @fileoverview Диалог коллекций текущего проекта в панели элементов. */
import { useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Library, X } from 'lucide-react';
import type { CollectionMeta } from '@shared/api-collections/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { CollectionList } from './catalog-list';
import { CollectionDetailPanel } from './catalog-detail';
import { collectionUrl } from './catalog-request';
import { ApiCollectionImport } from './import-panel';

/** Свойства каталога в палитре компонентов. */
interface CatalogProps {
  /** Идентификатор открытого проекта. */
  projectId: number;
  /** Открыт ли диалог. */
  open: boolean;
  /** Переключает видимость диалога в редакторе. */
  onOpenChange: (open: boolean) => void;
  /** Начальный экран при открытии из панели элементов. */
  initialScreen?: 'import' | 'list';
}

/**
 * Изолирует экран импорта, выбранную коллекцию и незавершённые чтения по проекту.
 * @param props - Проект и управление диалогом.
 * @returns Диалог каталога.
 */
export function ApiCollectionsCatalog({ projectId, open, onOpenChange, initialScreen }: CatalogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <CatalogContent key={projectId} projectId={projectId} initialScreen={initialScreen} onOpenChange={onOpenChange} />}
    </Dialog>
  );
}

/**
 * Переключает список, сохранённую коллекцию и импорт внутри одного диалога.
 * @param props - Проект текущего открытия.
 * @returns Содержимое диалога.
 */
function CatalogContent({ projectId, initialScreen, onOpenChange }: Omit<CatalogProps, 'open'>) {
  const [importOrigin, setImportOrigin] = useState<'palette' | 'list' | null>(initialScreen === 'import' ? 'palette' : null);
  const importing = importOrigin !== null;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const cache = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const screen = importing ? 'import' : selectedId ?? 'list';
  const previousScreen = useRef(screen);
  useLayoutEffect(() => {
    if (previousScreen.current === screen) return;
    previousScreen.current = screen;
    if (scrollArea.current) scrollArea.current.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [screen]);

  /**
   * Открывает только что добавленную коллекцию и обновляет список при возврате.
   * @param metadata - Подтверждённая сервером коллекция.
   */
  function showSaved(metadata: CollectionMeta) {
    void cache.invalidateQueries({ queryKey: [collectionUrl(projectId)] });
    setSelectedId(metadata.id);
    setImportOrigin(null);
  }

  return (
    <DialogContent hideClose className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl sm:p-0">
      <header className="flex shrink-0 items-center gap-3 border-b px-4 py-3 sm:px-6">
        <Library aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
        <DialogTitle ref={heading} tabIndex={-1} className="min-w-0 flex-1">{importing ? 'Импорт OpenAPI' : 'API-коллекции'}</DialogTitle>
        <DialogClose asChild>
          <Button type="button" aria-label="Закрыть" variant="ghost" size="icon"><X /></Button>
        </DialogClose>
      </header>
      <DialogDescription className="sr-only">Коллекции запросов API текущего проекта</DialogDescription>
      <div ref={scrollArea} className="min-h-0 overflow-y-auto p-4 sm:p-6">
        {importing ? (
          <ApiCollectionImport projectId={projectId}
            onCancel={() => importOrigin === 'palette' ? onOpenChange(false) : setImportOrigin(null)} onSaved={showSaved} />
        ) : selectedId ? (
          <>
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedId(null)} className="mb-3">
              <ArrowLeft /> К коллекциям
            </Button>
            <CollectionDetailPanel projectId={projectId} collectionId={selectedId} />
          </>
        ) : (
          <CollectionList projectId={projectId} onSelect={setSelectedId} onImport={() => setImportOrigin('list')} />
        )}
      </div>
    </DialogContent>
  );
}
