/**
 * @fileoverview Вкладка компонентов: иерархия + липкий контекст «главная › под»
 * @module components/editor/sidebar/components/components-tab
 */

import { useEditorAppearance } from '@/components/editor/shared/use-editor-appearance';
import { CanvasZoomSlot } from '@/components/editor/canvas/canvas-zoom-slot';
import { useRef, useState } from 'react';
import { ComponentDefinition } from '@shared/schema';
import type { CommandPreset } from '../massive/commands';
import type { PaletteMainCategory } from '../constants';
import { Folder, Search, Play } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useComponentsFilter } from './use-components-filter';
import { PaletteCategoryHeader } from './palette-category-header';
import { PaletteComponentCard } from './palette-component-card';
import { PaletteContextBar } from './palette-context-bar';
import { paletteSubCollapseKey } from './palette-collapse-key';
import { CommandPresetCard, CommandPresetsSection } from './palette-command-presets';
import { usePaletteScrollContext } from './use-palette-scroll-context';
import { ApiCollectionsEntry } from './api-collections-entry';

/** Заголовок секции пресетов команд внутри Bot API */
const COMMANDS_TITLE = 'Команды';

/** Пропсы вкладки компонентов */
export interface ComponentsTabProps {
  /** Активный проект для доступа к его коллекциям API. */
  projectId?: number;
  /** Активный лист для добавления операций API из палитры. */
  activeSheetId?: string;
  /** Показывает, раскрыт ли список элементов. */
  searchOpen?: boolean;
  /** Управляет раскрытием плавающей палитры. */
  onSearchOpenChange?: (open: boolean) => void;
  /** Открывает проекты из плавающей строки. */
  onShowProjects?: () => void;
  /** Разрешает показывать кнопки масштаба рядом с поиском этой палитры. */
  showCanvasZoomSlot?: boolean;
  /** Главные категории палитры */
  categories: PaletteMainCategory[];
  /** Пресеты команд */
  commandPresets?: CommandPreset[];
  /** Свёрнутые секции */
  collapsedCategories: Set<string>;
  /** Touch-состояние */
  touchState: {
    /** Компонент под пальцем */
    touchedComponent: ComponentDefinition | null;
    /** Идёт ли drag */
    isDragging: boolean;
  };
  /** Переключить секцию */
  onToggleCategory: (categoryTitle: string) => void;
  /** Touch start */
  onTouchStart: (e: React.TouchEvent, component: ComponentDefinition) => void;
  /** Touch move */
  onTouchMove: (e: React.TouchEvent) => void;
  /** Touch end */
  onTouchEnd: (e: React.TouchEvent) => void;
  /** Начало drag */
  onComponentDrag: (component: ComponentDefinition) => void;
  /** Добавить на холст */
  onComponentAdd?: (component: ComponentDefinition) => void;
}

/**
 * Вкладка компонентов с иерархией категорий
 * @param props - Свойства
 * @returns JSX элемент
 */
export function ComponentsTab({
  projectId,
  activeSheetId,
  categories,
  searchOpen = false,
  onSearchOpenChange,
  onShowProjects,
  showCanvasZoomSlot,
  commandPresets,
  collapsedCategories,
  touchState,
  onToggleCategory,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onComponentDrag,
  onComponentAdd,
}: ComponentsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  /** Сворачивает результаты и сбрасывает строку поиска. */
  const closeSearch = () => { setSearchQuery(''); onSearchOpenChange?.(false); };
  const floating = () => !!listRoot.current?.closest('[data-compact-palette]');
  const listRoot = useRef<HTMLDivElement>(null);
  const filtered = useComponentsFilter(categories, commandPresets, searchQuery);
  /** Показывает действие каталога в полном списке и при поиске по названию. */
  const showApiCollections = projectId !== undefined && 'api-коллекции openapi'.includes(searchQuery.trim().toLowerCase());
  /** Учитывает отключение HTTP-ноды администратором и для операций коллекций. */
  const httpAvailable = categories.some(main => main.subcategories.some(sub => sub.components.some(item => item.type === 'http_request')));
  const listRef = useRef<HTMLDivElement>(null);
  const scrollCtx = usePaletteScrollContext(listRef, !filtered);

  /**
   * Старт HTML5 drag для компонента
   * @param e - Событие
   * @param component - Компонент
   */
  const coloredIcons = useEditorAppearance('coloredIcons');
  const handleDragStart = (e: React.DragEvent, component: ComponentDefinition) => {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('application/json', JSON.stringify(component));
    e.dataTransfer.setData('text/plain', component.type);
    onComponentDrag(component);
  };

  return (
    <div ref={listRoot} data-component-list onKeyDown={e => { if (e.key === 'Escape' && e.currentTarget.contains(e.target as Node) && floating()) closeSearch(); }} className={`flex min-h-0 flex-col ${coloredIcons ? '' : '[&_[data-palette-icon-color]]:grayscale'}`}>
      <div data-component-search className="flex shrink-0 flex-wrap items-center gap-1 p-2">
        <div className="relative flex min-w-[min(100%,11rem)] flex-1 items-center gap-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            aria-label="Поиск компонентов"
            onFocus={() => { if (floating()) onSearchOpenChange?.(true); }}
            onClick={() => { if (floating()) onSearchOpenChange?.(true); }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск компонентов..."
            className="h-8 min-w-0 text-xs pl-8 pr-2"
          />
          <button type="button" data-search-projects className="hidden size-8 shrink-0 items-center justify-center rounded hover:bg-muted" aria-label="Проекты" title="Проекты" onClick={onShowProjects}><Folder className="size-4" /></button>
          <button type='button' data-search-toggle aria-expanded={searchOpen}
            aria-label={searchOpen ? 'Свернуть список элементов' : 'Раскрыть список элементов'}
            title={searchOpen ? 'Свернуть список элементов' : 'Раскрыть список элементов'}
            className='ml-1 hidden h-8 w-7 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground hover:text-foreground'
            onClick={() => onSearchOpenChange?.(!searchOpen)}>
            <Play aria-hidden='true' className={searchOpen ? 'size-3 rotate-180 fill-current' : 'size-3 fill-current'} />
          </button>
        </div>
        {showCanvasZoomSlot && <CanvasZoomSlot />}
      </div>

      {/** Прокручиваем только содержимое под поиском и кнопками масштаба. */}
      <div data-palette-results className="min-h-0 overflow-y-auto overscroll-contain px-2 pb-2 space-y-1.5">
      {showApiCollections && <ApiCollectionsEntry key={projectId} projectId={projectId} activeSheetId={activeSheetId}
        onComponentAdd={httpAvailable ? onComponentAdd : undefined} />}

      {filtered && !filtered.hasResults && !showApiCollections && (
        <p className="text-xs text-muted-foreground text-center py-4">Ничего не найдено</p>
      )}

      {filtered && filtered.hasResults && (
        <div className="space-y-1">
          {filtered.components.map((component) => (
            <PaletteComponentCard
              key={component.id}
              component={component}
              isTouchDragging={
                touchState.touchedComponent?.id === component.id && touchState.isDragging
              }
              onDragStart={handleDragStart}
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
              onComponentAdd={onComponentAdd}
            />
          ))}
          {filtered.presets.map((preset) => (
            <CommandPresetCard key={preset.id} preset={preset} />
          ))}
        </div>
      )}

      {!filtered && (
        <>
          <PaletteContextBar
            context={scrollCtx}
            mainCollapsed={collapsedCategories.has(scrollCtx?.main ?? '')}
            subCollapsed={
              !!scrollCtx?.main
              && !!scrollCtx.sub
              && collapsedCategories.has(paletteSubCollapseKey(scrollCtx.main, scrollCtx.sub))
            }
            onToggleMain={() => {
              if (scrollCtx?.main) onToggleCategory(scrollCtx.main);
            }}
            onToggleSub={() => {
              if (!scrollCtx?.main || !scrollCtx.sub) return;
              onToggleCategory(paletteSubCollapseKey(scrollCtx.main, scrollCtx.sub));
            }}
          />
          <div ref={listRef} className="space-y-1.5">
            {categories.map((main) => {
              const mainCount = main.subcategories.reduce((n, s) => n + s.components.length, 0)
                + (main.title === 'Telegram-бот' && commandPresets ? commandPresets.length : 0);
              const mainCollapsed = collapsedCategories.has(main.title);

              return (
                <div key={main.title} className="space-y-1.5">
                  <div
                    data-palette-section
                    data-palette-main={main.title}
                    data-palette-sub=""
                    data-palette-icon={main.icon}
                  >
                    <PaletteCategoryHeader
                      title={main.title}
                      description={main.description}
                      count={mainCount}
                      collapsed={mainCollapsed}
                      onToggle={() => onToggleCategory(main.title)}
                      variant="main"
                      icon={main.icon}
                      testId={`category-${main.title}`}
                    />
                  </div>
                  {!mainCollapsed && (
                    <div className="space-y-1 pl-1 sm:pl-2">
                      {main.subcategories.map((sub) => {
                        const subKey = paletteSubCollapseKey(main.title, sub.title);
                        const subCollapsed = collapsedCategories.has(subKey);
                        return (
                          <div
                            key={subKey}
                            data-palette-section
                            data-palette-main={main.title}
                            data-palette-sub={sub.title}
                            data-palette-icon={main.icon}
                          >
                            <PaletteCategoryHeader
                              title={sub.title}
                              description={sub.description}
                              count={sub.components.length}
                              collapsed={subCollapsed}
                              onToggle={() => onToggleCategory(subKey)}
                              variant="sub"
                              testId={`category-${subKey}`}
                            />
                            {!subCollapsed && (
                              <div className="space-y-1 mt-1">
                                {sub.components.map((component) => (
                                  <PaletteComponentCard
                                    key={component.id}
                                    component={component}
                                    isTouchDragging={
                                      touchState.touchedComponent?.id === component.id
                                      && touchState.isDragging
                                    }
                                    onDragStart={handleDragStart}
                                    onTouchStart={onTouchStart}
                                    onTouchMove={onTouchMove}
                                    onTouchEnd={onTouchEnd}
                                    onComponentAdd={onComponentAdd}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {main.title === 'Telegram-бот'
                        && commandPresets
                        && commandPresets.length > 0 && (
                        <div
                          data-palette-section
                          data-palette-main={main.title}
                          data-palette-sub={COMMANDS_TITLE}
                          data-palette-icon={main.icon}
                        >
                          <CommandPresetsSection
                            presets={commandPresets}
                            collapsed={collapsedCategories.has(
                              paletteSubCollapseKey(main.title, COMMANDS_TITLE),
                            )}
                            onToggle={() =>
                              onToggleCategory(paletteSubCollapseKey(main.title, COMMANDS_TITLE))
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
      </div>
    </div>
  );
}
