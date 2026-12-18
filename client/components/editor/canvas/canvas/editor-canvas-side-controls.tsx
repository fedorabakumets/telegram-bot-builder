/**
 * @fileoverview Кнопки масштаба и полноэкранного режима холста редактора.
 */

import { Expand, Maximize2, Minimize2, Minus, Plus } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useCanvasZoomSlot } from '../canvas-zoom-slot';
import { useEditorAppearance } from '../../shared/use-editor-appearance';
import { CanvasZoomStepButton } from './canvas-zoom-step-button';

/** Свойства левой панели холста */
interface EditorCanvasSideControlsProps {
  /** Текущий масштаб в процентах */
  zoom: number;
  /** Можно увеличить */
  canZoomIn: boolean;
  /** Можно уменьшить */
  canZoomOut: boolean;
  /** Приблизить */
  onZoomIn: () => void;
  /** Отдалить */
  onZoomOut: () => void;
  /** Уместить узлы в экран */
  onFit: () => void;
  /** Уместить недоступно, если узлов нет */
  canFit: boolean;
  /** Можно показывать кнопки в строке поиска рядом с текущим видом холста. */
  attachToSearch: boolean;
  /** Холст на весь экран */
  isFullscreen: boolean;
  /** Включить или выключить полный экран */
  onToggleFullscreen: () => void;
}

/** Квадратная кнопка как на холсте ботов */
const BTN =
  'flex items-center justify-center rounded-lg text-blue-700/65 dark:text-blue-200/65 ' +
  'hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-blue-200 transition-colors disabled:opacity-30';

/** Карточка группы кнопок */
const GROUP =
  'flex flex-col items-center gap-0.5 rounded-xl border border-blue-500/20 ' +
  'bg-white/90 p-1 shadow-[0_6px_20px_rgba(37,99,235,0.1)] backdrop-blur ' +
  'dark:border-blue-400/15 dark:bg-slate-950/90';

/**
 * Размещает кнопки масштаба с поддержкой удержания и кнопку полного экрана.
 * @param props - Свойства панели
 * @returns Левые кнопки холста
 */
export function EditorCanvasSideControls({
  zoom,
  canZoomIn,
  canZoomOut,
  onZoomIn,
  onZoomOut,
  onFit,
  canFit,
  attachToSearch,
  isFullscreen,
  onToggleFullscreen,
}: EditorCanvasSideControlsProps) {
  const atTop = useEditorAppearance('zoomControlsAtTop');
  const searchSlot = useCanvasZoomSlot();
  const target = attachToSearch && !isFullscreen ? searchSlot : null;
  const fullscreenLabel = isFullscreen ? 'Выйти из полного экрана' : 'Полный экран';
  const zoomButton = `${BTN} ${atTop ? 'size-8' : 'size-9'}`;
  const zoomControls = (
    <div
      data-canvas-controls="true"
      data-canvas-zoom-controls={atTop ? 'top' : 'bottom'}
      role="group"
      aria-label="Масштаб холста"
      className={atTop ? 'flex items-center rounded-lg border border-border bg-background/95 shadow-sm' : GROUP}
    >
      <CanvasZoomStepButton className={zoomButton} onStep={onZoomIn} disabled={!canZoomIn} title="Приблизить">
        <Plus className="h-4 w-4" />
      </CanvasZoomStepButton>
      <div
        className="flex h-7 w-9 items-center justify-center text-[10px] font-medium tabular-nums text-muted-foreground"
        title="Масштаб"
      >
        {Math.round(zoom)}%
      </div>
      <CanvasZoomStepButton className={zoomButton} onStep={onZoomOut} disabled={!canZoomOut} title="Отдалить">
        <Minus className="h-4 w-4" />
      </CanvasZoomStepButton>
      <button type="button" className={zoomButton} onClick={onFit} disabled={!canFit} title="Уместить" aria-label="Уместить">
        <Expand className="h-4 w-4" />
      </button>
    </div>
  );

  /** В узкой палитре те же действия открываются по нажатию на процент. */
  const searchZoom = (
    <>
      {zoomControls}
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" data-compact-zoom data-canvas-controls="true"
            aria-label={`Масштаб холста, ${Math.round(zoom)}%`}
            className="hidden h-8 min-w-11 items-center justify-center rounded-lg border bg-background px-1 text-xs font-medium tabular-nums hover:bg-muted">
            {Math.round(zoom)}%
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" collisionPadding={8} aria-label="Управление масштабом"
          data-canvas-controls="true" className="w-auto rounded-lg border-0 p-0 [&_button]:size-11">
          {zoomControls}
        </PopoverContent>
      </Popover>
    </>
  );
  return (
    <>
      {atTop && (target ? createPortal(searchZoom, target) : (
        <div className="pointer-events-auto absolute left-3 top-2 z-40 col-start-1 row-start-2">
          {zoomControls}
        </div>
      ))}
      <div data-canvas-controls="true" className="pointer-events-auto absolute bottom-4 left-4 z-40 flex flex-col gap-2">
        {!atTop && zoomControls}
        <div className={GROUP}>
          <button type="button" className={`${BTN} size-9`} onClick={onToggleFullscreen} title={fullscreenLabel} aria-label={fullscreenLabel}>
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </>
  );
}
