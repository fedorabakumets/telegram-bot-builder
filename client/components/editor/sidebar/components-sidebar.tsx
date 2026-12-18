/**
 * @fileoverview Боковая панель редактора с компонентами и управлением проектами
 * @module components/editor/sidebar/components-sidebar
 */

import { BotProject } from '@shared/schema';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  handleProjectDragStart,
  handleProjectDragOver,
  handleProjectDragLeave,
  handleProjectDragEnd,
  handleProjectDrop,
  handleProjectClick,
  handleContainerDragLeave,
} from './handlers';
import { componentCategories, commandPresets } from './constants';
import { filterDisabledCategories } from './filter-disabled-categories';
import type { ComponentsSidebarProps } from './types';
import { useSidebarTabs } from './hooks/use-sidebar-tabs';
import { usePaletteRequest } from './palette-request';
import { useSidebarDragState } from './hooks/use-sidebar-drag-state';
import { useSidebarEditing } from './hooks/use-sidebar-editing';
import { useSidebarCategories } from './hooks/use-sidebar-categories';
import { useSidebarImport } from './hooks/use-sidebar-import';
import { useSidebarImportHandler } from './hooks/use-sidebar-import-handler';
import { useSidebarTouch } from './hooks/use-sidebar-touch';
import { useSidebarFileUpload } from './hooks/use-sidebar-file-upload';
import { useProjectsQuery } from './hooks/use-projects-query';
import { useArchiveProjectMutation } from './hooks/use-archive-project-mutation';
import { ProjectsViewToggle, type ProjectsViewMode } from './components/projects-view-toggle';
import { useCreateProjectMutation } from './hooks/use-create-project-mutation';
import { useDeleteProjectMutation } from './hooks/use-delete-project-mutation';
import { useDuplicateProjectMutation } from './hooks/use-duplicate-project-mutation';
import { useSidebarSheetDrag } from './hooks/use-sidebar-sheet-drag';
import { useProjectEditing } from './hooks/use-project-editing';
import { createTouchHandlers, registerGlobalTouchHandlers } from './components/sidebar-touch-handlers';
import { ProjectCardWrapper } from './components/project-card-wrapper';
import { ComponentsTab } from './components/components-tab';
import { SidebarHeader } from './components/sidebar-header';
import { ImportDialog } from './components/import-dialog';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { Blocks, Home, Play, Plus, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useDisabledNodeTypes } from '@/hooks/use-disabled-node-types';
import { apiRequest } from '@/queryClient';
import { useIsMobile } from '@/components/editor/header/hooks/use-mobile';

/**
 * Компонент боковой панели с компонентами и управлением проектами
 * Предоставляет drag-and-drop интерфейс для добавления компонентов на холст,
 * управление проектами и листами, а также настройки макета
 * @param props - Свойства компонента ComponentsSidebarProps
 * @returns JSX элемент боковой панели
 */
export function ComponentsSidebar({
  onComponentDrag,
  onComponentAdd,
  onProjectSelect,
  currentProjectId,
  activeSheetId,
  onToggleCanvas,
  onToggleHeader,
  onToggleProperties,
  onShowFullLayout,
  canvasVisible = false,
  headerVisible = false,
  propertiesVisible = false,
  showLayoutButtons = false,
  onSheetDelete,
  onSheetRename,
  onSheetDuplicate,
  onSheetSelect,
  isMobile = false,
  mobilePaletteOpen,
  onMobilePaletteChange,
  onClose,
  onNodeFocus,
}: ComponentsSidebarProps) {
  // Хук управления вкладками
  const { currentTab, setCurrentTab } = useSidebarTabs();
  const [projectsView, setProjectsView] = useState<ProjectsViewMode>('active');
  const { data: disabledNodeTypesData } = useDisabledNodeTypes();
  const visibleCategories = useMemo(
    () => filterDisabledCategories(componentCategories, disabledNodeTypesData?.disabled),
    [disabledNodeTypesData?.disabled],
  );

  // Хук управления drag-and-drop
  const {
    projectDragState,
    sheetDragState,
    setDraggedProject,
    setDragOverProject,
    setDraggedSheet,
    setDragOverSheet,
  } = useSidebarDragState();

  // Хук управления редактированием
  const {
    editingState,
    startEditing: startEditingSheet,
    saveEditing: saveEditingSheet,
    cancelEditing: cancelEditingSheet,
    setEditingName,
  } = useSidebarEditing();

  // Хук управления редактированием проекта
  const {
    editingState: projectEditingState,
    startEditing: startEditingProject,
    saveEditing: saveEditingProject,
    cancelEditing: cancelEditingProject,
    setEditingName: setProjectEditingName,
  } = useProjectEditing();

  // Хук управления категориями
  const {
    collapsedCategories,
    toggleCategory,
  } = useSidebarCategories();

  // Хук управления импортом
  const {
    importState,
    openDialog: openImportDialog,
    closeDialog: closeImportDialog,
    setJsonText: setImportJsonText,
    setPythonText: setImportPythonText,
    setError: setImportError,
    clearImport,
  } = useSidebarImport();

  // Хук управления touch
  const touchHook = useSidebarTouch();

  // Создаём touch-обработчики
  const { handleTouchStart, handleTouchMove, handleTouchEnd } = createTouchHandlers({
    touchHook,
    onComponentDrag
  });

  // Рефы для импорта файлов
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isActuallyMobile = useIsMobile();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Хук загрузки файлов
  const { handleFileUpload } = useSidebarFileUpload({
    setImportJsonText,
    setImportPythonText,
    setImportError,
    toast,
  });

  /**
   * Глобальные touch обработчики для лучшей поддержки мобильных устройств
   * Обеспечивают корректную работу drag-and-drop на всем экране
   */
  useEffect(() => {
    return registerGlobalTouchHandlers(touchHook.touchState, touchHook.endTouch);
  }, [touchHook.touchState.isDragging, touchHook.touchState.touchedComponent, touchHook.endTouch]);

  /**
   * Загрузка списка проектов с сервера
   * Данные всегда считаются устаревшими для немедленного обновления
   */
  const { projects, isLoading } = useProjectsQuery(projectsView === 'archived');
  const { archiveProject, unarchiveProject, isPending: isArchivePending } = useArchiveProjectMutation();

  // Хук обработки импорта проектов
  const { handleImportProject } = useSidebarImportHandler({
    queryClient,
    toast,
    onProjectSelect,
    importState,
    clearImport,
    closeImportDialog,
    setImportError,
    projects,
  });

  // Хук для создания проекта
  const { createProject, isPending: isCreatingProject } = useCreateProjectMutation();

  // Хук для удаления проекта
  const { deleteProject } = useDeleteProjectMutation();

  // Хук для дублирования проекта
  const { duplicateProject } = useDuplicateProjectMutation();

  // Хук для управления перетаскиванием листов
  const { handleSheetDragStart, handleSheetDropOnProject } = useSidebarSheetDrag({
    setDraggedSheet,
    setDragOverSheet,
    sheetDragState,
    projects,
  });

  /**
   * Обработчик создания нового проекта
   * Запускает мутацию создания проекта
   */
  const handleCreateProject = () => {
    createProject({ existingNames: projects.map(p => p.name), onProjectSelect });
  };

  const handleDeleteProject = (projectId: number) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    // Если удаляем активный проект — переключаемся на соседний после удаления
    if (currentProjectId === projectId && onProjectSelect) {
      const remaining = projects.filter(p => p.id !== projectId);
      const next = remaining[0];
      if (next) {
        setTimeout(() => onProjectSelect(next.id), 100);
      }
    }
    deleteProject(projectId);
  };

  /**
   * Обработчик дублирования проекта
   * Запускает мутацию создания полной копии проекта
   * @param projectId - Идентификатор дублируемого проекта
   */
  const handleDuplicateProject = (projectId: number) => duplicateProject(projectId);

  // Обработчики inline редактирования листов
  const handleStartEditingSheet = (sheetId: string, currentName: string) => {
    startEditingSheet(sheetId, currentName);
  };

  const handleSaveSheetName = () => {
    const { sheetId, newName } = saveEditingSheet();
    if (sheetId && newName.trim() && onSheetRename) {
      onSheetRename(sheetId, newName.trim());
    }
  };

  const handleCancelEditingSheet = () => {
    cancelEditingSheet();
  };

  // Обработчики inline редактирования проекта
  const handleStartEditingProject = (projectId: number, currentName: string) => {
    startEditingProject(projectId, currentName);
  };

  const handleSaveProjectName = async () => {
    const { projectId, newName } = saveEditingProject();
    if (projectId && newName.trim()) {
      try {
        const project = projects.find(p => p.id === projectId);
        if (project) {
          await apiRequest('PUT', `/api/projects/${projectId}`, { name: newName.trim() });
          // Обновляем кэш локально без рефетча — чтобы не менялся порядок
          const updated = projects.map(p => p.id === projectId ? { ...p, name: newName.trim() } : p);
          queryClient.setQueryData(['/api/projects'], updated);
          // Обновляем кэш конкретного проекта (используется в шапке и других местах)
          queryClient.setQueryData([`/api/projects/${projectId}`], { ...project, name: newName.trim() });
          toast({
            title: "✅ Проект переименован",
            description: `"${project.name}" → "${newName.trim()}"`,
          });
        }
      } catch (error: any) {
        toast({
          title: "❌ Ошибка",
          description: error.message,
          variant: "destructive",
        });
      }
    }
  };

  const handleCancelEditingProject = () => {
    cancelEditingProject();
  };

  /**
   * Обработчик массового перемещения узлов между листами проекта
   * @param projectId - Идентификатор проекта
   * @param sourceSheetId - Идентификатор исходного листа
   * @param nodeIds - Массив идентификаторов узлов
   * @param targetSheetId - Идентификатор целевого листа
   */
  const handleBulkMoveNodes = useCallback(async (
    projectId: number,
    sourceSheetId: string,
    nodeIds: string[],
    targetSheetId: string,
  ) => {
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;
    const data = project.data as any;
    if (!data?.sheets) return;
    const sourceSheet = data.sheets.find((s: any) => s.id === sourceSheetId);
    if (!sourceSheet) return;
    const movedNodes = (sourceSheet.nodes || []).filter((n: any) => nodeIds.includes(n.id));
    const updatedSheets = data.sheets.map((sheet: any) => {
      if (sheet.id === sourceSheetId) {
        return { ...sheet, nodes: (sheet.nodes || []).filter((n: any) => !nodeIds.includes(n.id)) };
      }
      if (sheet.id === targetSheetId) {
        return { ...sheet, nodes: [...(sheet.nodes || []), ...movedNodes] };
      }
      return sheet;
    });
    const newData = { ...data, sheets: updatedSheets };
    try {
      await apiRequest('PUT', `/api/projects/${projectId}`, { data: newData });
      const updatedProjects = projects.map((p) =>
        p.id === projectId ? { ...p, data: newData } : p
      );
      queryClient.setQueryData(['/api/projects'], updatedProjects);
      queryClient.setQueryData([`/api/projects/${projectId}`], { ...project, data: newData });
      const targetSheet = data.sheets.find((s: any) => s.id === targetSheetId);
      toast({ title: '✅ Узлы перемещены', description: `${movedNodes.length} узл. → "${targetSheet?.name || targetSheetId}"` });
    } catch (error: any) {
      toast({ title: '❌ Ошибка', description: error.message, variant: 'destructive' });
    }
  }, [projects, queryClient, toast]);

  /** Помнит, что проекты открыли из плавающей строки поиска. */
  const projectsFromSearch = useRef(false);
  /** Сохраняет состояние раскрытия списка проектов в мини-панели. */
  const [desktopProjectsOpen, setDesktopProjectsOpen] = useState(true);
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);

  /** На телефоне обе вкладки раскрываются в одной панели над холстом. */
  const mobilePalette = mobilePaletteOpen !== undefined;
  const projectsOpen = mobilePaletteOpen ?? desktopProjectsOpen;
  const paletteSearchOpen = mobilePaletteOpen ?? desktopSearchOpen;
  const setProjectsOpen = mobilePalette && onMobilePaletteChange || setDesktopProjectsOpen;
  const setPaletteSearchOpen = mobilePalette && onMobilePaletteChange || setDesktopSearchOpen;

  /** На десктопе свёрнутая палитра занимает высоту списка, включая результаты поиска. */
  const fitPalette = !isActuallyMobile && !isMobile && currentTab === 'elements'
    && visibleCategories.every(category => collapsedCategories.has(category.title));

  const floatingProjects = currentTab === 'projects' && (mobilePalette || (!isActuallyMobile && !isMobile && projectsFromSearch.current));
  /** Фильтрует названия в выбранном списке активных или архивных проектов. */
  const [projectQuery, setProjectQuery] = useState('');
  const query = floatingProjects ? projectQuery.trim().toLowerCase() : '';
  const visibleProjects = projects.filter(project => project.name.toLowerCase().includes(query));
  /** Возвращает из проектов к раскрытому списку элементов. */
  const showElements = useCallback(() => {
    projectsFromSearch.current = false;
    setPaletteSearchOpen(true);
    setCurrentTab('elements');
  }, [setCurrentTab, setPaletteSearchOpen]);
  /** После открытия вкладки переводим фокус на поиск в этой палитре. */
  const paletteRequest = usePaletteRequest();
  const panel = useRef<HTMLDivElement>(null);
  /** Сворачиваем плавающий список по нажатию снаружи, сохраняя запрос и действие на холсте. */
  useEffect(() => {
    if (!paletteSearchOpen || currentTab !== 'elements') return;
    const palette = panel.current?.closest('[data-compact-palette]');
    if (!palette?.closest('#combo-left-panel, [data-mobile-palette]')) return;

    /**
     * Учитывает границы всей панели, включая поиск, масштаб и полосу прокрутки.
     * @param event - Нажатие мышью, пером или пальцем.
     */
    function collapseOutside(event: PointerEvent) {
      if (event.button !== 0 || !palette || event.composedPath().includes(palette)) return;
      setPaletteSearchOpen(false);
    }

    document.addEventListener('pointerdown', collapseOutside, true);
    return () => document.removeEventListener('pointerdown', collapseOutside, true);
  }, [paletteSearchOpen, currentTab, setPaletteSearchOpen]);

  useEffect(() => {
    if (!paletteRequest?.pending || !panel.current?.getClientRects().length) return;
    if (currentTab !== 'elements' || !paletteSearchOpen) {
      showElements();
      return;
    }
    panel.current.querySelector<HTMLInputElement>('[data-component-list] [data-component-search] input')?.focus();
    paletteRequest.setPending(false);
  }, [paletteRequest, currentTab, paletteSearchOpen, showElements]);
  const sidebarContent = (
    <div ref={panel} className={`flex min-h-0 flex-col overflow-hidden ${fitPalette ? "max-h-full" : "h-full"}`}>
      {/* Sidebar Header */}
      {floatingProjects ? (
        <div data-component-search className="relative flex shrink-0 items-center gap-1 p-2">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 size-3.5 text-muted-foreground" />
          <Input type="search" aria-label="Поиск проектов" placeholder="Поиск проектов..."
            className="h-8 min-w-0 pl-7 pr-1 text-xs" value={projectQuery}
            onFocus={() => setProjectsOpen(true)} onClick={() => setProjectsOpen(true)}
            onChange={event => setProjectQuery(event.target.value)} />
          <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" onClick={showElements}
            aria-label="К элементам" title="К элементам">
            <Blocks aria-hidden="true" className="size-4" />
          </Button>
          <button type="button" aria-expanded={projectsOpen}
            aria-label={projectsOpen ? 'Свернуть список проектов' : 'Раскрыть список проектов'}
            title={projectsOpen ? 'Свернуть список проектов' : 'Раскрыть список проектов'}
            className="inline-flex h-8 w-7 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground hover:text-foreground"
            onClick={() => setProjectsOpen(!projectsOpen)}>
            <Play aria-hidden="true" className={projectsOpen ? 'size-3 rotate-180 fill-current' : 'size-3 fill-current'} />
          </button>
        </div>
      ) : <SidebarHeader
        currentTab={currentTab}
        onTabChange={(tab) => { if (tab === 'elements') projectsFromSearch.current = false; setPaletteSearchOpen(false); setCurrentTab(tab); }}
        showLayoutButtons={showLayoutButtons}
        canvasVisible={canvasVisible}
        headerVisible={headerVisible}
        propertiesVisible={propertiesVisible}
        onToggleCanvas={onToggleCanvas}
        onToggleHeader={onToggleHeader}
        onToggleProperties={onToggleProperties}
        onShowFullLayout={onShowFullLayout}
        onClose={projectsFromSearch.current ? () => {
          projectsFromSearch.current = false;
          setPaletteSearchOpen(false);
          setCurrentTab('elements');
        } : onClose}
        projectsView={projectsView}
        onProjectsViewChange={setProjectsView}
      />}

      {/** Боковые отступы палитры задаёт вкладка элементов. */}
      {/** Вкладка элементов сама прокручивает результаты под неподвижной строкой поиска. */}
      <div hidden={floatingProjects && !projectsOpen} className={`min-h-0 ${fitPalette ? '' : 'flex-1'} ${currentTab === 'elements' ? 'flex flex-col' : 'overflow-y-auto space-y-4 px-4 pb-4'}`}>
        {currentTab === 'projects' && (
          <div className="space-y-4 pt-3">
            {floatingProjects && <ProjectsViewToggle value={projectsView} onChange={setProjectsView} />}
            {/** Действия над списком располагаются под заголовком и переносятся по ширине панели. */}
            <div className="space-y-3 mb-4">
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-foreground">
                  Проекты ({visibleProjects.length})
                </h3>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="default"
                    variant="outline"
                    className="min-w-0 flex-1 h-8 px-2 gap-1.5 text-xs font-medium rounded-md"
                    onClick={handleCreateProject}
                    disabled={isCreatingProject}
                    title="Создать новый проект"
                    data-testid="button-create-project"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Создать</span>
                  </Button>
                  <Button
                    size="default"
                    variant="outline"
                    className="min-w-0 flex-1 h-8 px-2 gap-1.5 text-xs font-medium rounded-md"
                    onClick={() => {
                      openImportDialog();
                      setImportJsonText('');
                      setImportError('');
                    }}
                    title="Импортировать проект из JSON"
                    data-testid="button-import-project"
                  >
                    <i className="fas fa-upload text-xs" />
                    <span>Импорт</span>
                  </Button>
                </div>
              </div>

            </div>

            {/* Диалог импорта проекта */}
            <ImportDialog
              isOpen={importState.isOpen}
              importState={importState}
              onOpenChange={(open) => open ? openImportDialog() : closeImportDialog()}
              onJsonTextChange={setImportJsonText}
              onPythonTextChange={setImportPythonText}
              onErrorChange={setImportError}
              onImport={handleImportProject}
              fileInputRef={fileInputRef}
              onFileUpload={handleFileUpload}
            />

            {/* Список проектов */}
            {isLoading ? (
              <div className="text-center py-4">
                <div className="w-6 h-6 bg-muted rounded-lg flex items-center justify-center mx-auto mb-2">
                  <i className="fas fa-spinner fa-spin text-muted-foreground text-xs"></i>
                </div>
                <p className="text-xs text-muted-foreground">Загрузка...</p>
              </div>
            ) : !isLoading && projects.length === 0 ? (
              <div className="text-center py-8">
                <div className="bg-muted/30 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                  <Home className="h-8 w-8 text-muted-foreground" />
                </div>
                <h4 className="text-sm font-medium text-foreground mb-2">
                  {projectsView === 'archived' ? 'Архив пуст' : 'Нет проектов'}
                </h4>
                <p className="text-xs text-muted-foreground mb-4">
                  {projectsView === 'archived'
                    ? 'Здесь появятся проекты, которые вы отправите в архив'
                    : 'Создайте первый проект для начала работы'}
                </p>
                {projectsView === 'active' && (
                <Button size="default" onClick={handleCreateProject} disabled={isCreatingProject} className="h-10 px-6">
                  <Plus className="h-4 w-4 mr-2" />
                  {isCreatingProject ? 'Создание...' : 'Создать проект'}
                </Button>
                )}
              </div>
            ) : visibleProjects.length === 0 ? (
              <p className="py-3 text-sm text-muted-foreground" role="status">По вашему запросу проектов не найдено</p>
            ) : (
              <div
                className="space-y-3"
                onDragLeave={() => handleContainerDragLeave(setDragOverProject, setDragOverSheet)}
              >
                {visibleProjects.sort((a, b) => {
                  if (a.id === currentProjectId) return -1;
                  if (b.id === currentProjectId) return 1;
                  return 0;
                }).map((project: BotProject) => (
                  <ProjectCardWrapper
                    key={project.id}
                    project={project}
                    queryClient={queryClient}
                    setDraggedProject={setDraggedProject}
                    setDragOverProject={setDragOverProject}
                    toast={toast}
                    isActive={currentProjectId === project.id}
                    currentProjectId={currentProjectId}
                    activeSheetId={activeSheetId}
                    onProjectSelect={onProjectSelect}
                    onProjectDelete={handleDeleteProject}
                    onProjectDuplicate={handleDuplicateProject}
                    onSheetSelect={onSheetSelect}
                    onSheetRename={onSheetRename}
                    onSheetDuplicate={onSheetDuplicate}
                    onSheetDelete={onSheetDelete}
                    onNodeFocus={onNodeFocus}
                    dragState={{
                      draggedProject: projectDragState.draggedProject,
                      dragOverProject: projectDragState.dragOverProject,
                      draggedSheet: sheetDragState.draggedSheet,
                      dragOverSheet: sheetDragState.dragOverSheet,
                    }}
                    onProjectDragStart={(e: React.DragEvent) => handleProjectDragStart(e, { project, setDraggedSheet, setDraggedProject })}
                    onProjectDragEnd={() => handleProjectDragEnd(setDraggedProject, setDragOverProject)}
                    onProjectClick={() => handleProjectClick({ draggedProject: projectDragState.draggedProject, setDraggedProject, setDragOverProject })}
                    onProjectDragOver={(e: React.DragEvent) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      handleProjectDragOver(e, project.id, setDragOverProject);
                      if (sheetDragState.draggedSheet) {
                        console.log('🎯 Sheet over project:', project.id);
                        setDragOverSheet(`project-${project.id}`);
                      }
                    }}
                    onProjectDragLeave={() => {
                      handleProjectDragLeave(setDragOverProject);
                      setDragOverSheet(null);
                    }}
                    onProjectDrop={(e: React.DragEvent) => {
                      console.log('🎯 Drop on project:', sheetDragState.draggedSheet, projectDragState.draggedProject);
                      if (sheetDragState.draggedSheet) {
                        handleSheetDropOnProject(e, project.id);
                      } else if (projectDragState.draggedProject) {
                        handleProjectDrop(e, { draggedProject: projectDragState.draggedProject, targetProject: project, queryClient, setDraggedProject, setDragOverProject, toast });
                      }
                    }}
                    onSheetDragStart={(e: React.DragEvent, sheetId: string) => {
                      if (sheetId) handleSheetDragStart(e, sheetId, project.id);
                    }}
                    onSheetDragOver={() => {}}
                    onSheetDragLeave={() => {
                      setDraggedSheet(null);
                    }}
                    onSheetDrop={() => {}}
                    editingState={editingState}
                    onStartEditingSheet={handleStartEditingSheet}
                    onSaveSheetName={handleSaveSheetName}
                    onCancelEditSheetName={handleCancelEditingSheet}
                    onEditingSheetNameChange={setEditingName}
                    projectEditingState={projectEditingState}
                    onStartEditingProject={handleStartEditingProject}
                    onSaveProjectName={handleSaveProjectName}
                    onCancelEditProjectName={handleCancelEditingProject}
                    onEditingProjectNameChange={setProjectEditingName}
                    allProjects={projects}
                    onMoveSheetToProject={async (sourceProjectId: number, targetProjectId: number, sheetId: string) => {
                      const sourceProject = projects.find(p => p.id === sourceProjectId);
                      const targetProject = projects.find(p => p.id === targetProjectId);
                      if (!sourceProject || !targetProject) return;

                      const sourceData = sourceProject.data as any;
                      const targetData = targetProject.data as any;

                      if (!sourceData?.sheets || !targetData?.sheets) return;

                      const sourceSheetIndex = sourceData.sheets.findIndex((s: any) => s.id === sheetId);
                      if (sourceSheetIndex === -1) return;

                      const sheetToMove = sourceData.sheets[sourceSheetIndex];
                      const newSheet = JSON.parse(JSON.stringify(sheetToMove));
                      targetData.sheets.push(newSheet);
                      sourceData.sheets.splice(sourceSheetIndex, 1);

                      try {
                        await Promise.all([
                          apiRequest('PUT', `/api/projects/${sourceProjectId}`, { data: sourceData }),
                          apiRequest('PUT', `/api/projects/${targetProjectId}`, { data: targetData })
                        ]);

                        const updatedProjects = projects.map(p => {
                          if (p.id === sourceProjectId) return { ...p, data: sourceData };
                          if (p.id === targetProjectId) return { ...p, data: targetData };
                          return p;
                        });
                        queryClient.setQueryData(['/api/projects'], updatedProjects);

                        toast({
                          title: "✅ Лист перемещен",
                          description: `"${sheetToMove.name}" → "${targetProject.name}"`,
                        });
                      } catch (error: any) {
                        toast({
                          title: "❌ Ошибка",
                          description: error.message,
                          variant: "destructive",
                        });
                      }
                    }}
                    onSheetReorder={async (projectId: number, fromIndex: number, toIndex: number) => {
                      const proj = projects.find(p => p.id === projectId);
                      if (!proj) return;
                      const data = proj.data as any;
                      if (!data?.sheets) return;
                      const sheets = [...data.sheets];
                      const [moved] = sheets.splice(fromIndex, 1);
                      sheets.splice(toIndex, 0, moved);
                      const newData = { ...data, sheets };
                      try {
                        await apiRequest('PUT', `/api/projects/${projectId}`, { data: newData });
                        const updatedProjects = projects.map(p => p.id === projectId ? { ...p, data: newData } : p);
                        queryClient.setQueryData(['/api/projects'], updatedProjects);
                        queryClient.setQueryData([`/api/projects/${projectId}`], { ...proj, data: newData });
                      } catch (error: any) {
                        toast({ title: "❌ Ошибка", description: error.message, variant: "destructive" });
                      }
                    }}
                    onBulkMoveNodes={(sourceSheetId, nodeIds, targetSheetId) =>
                      handleBulkMoveNodes(project.id, sourceSheetId, nodeIds, targetSheetId)
                    }
                    isArchivedView={projectsView === 'archived'}
                    onArchiveProject={archiveProject}
                    onUnarchiveProject={unarchiveProject}
                    isArchivePending={isArchivePending}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {currentTab === 'elements' && (
          <ComponentsTab
            projectId={currentProjectId}
            activeSheetId={activeSheetId}
            categories={visibleCategories}
            commandPresets={commandPresets}
            collapsedCategories={collapsedCategories}
            touchState={touchHook.touchState}
            onToggleCategory={toggleCategory}
            searchOpen={paletteSearchOpen}
            onSearchOpenChange={setPaletteSearchOpen}
            onShowProjects={() => { projectsFromSearch.current = true; setPaletteSearchOpen(false); setProjectsOpen(true); setCurrentTab('projects'); }}
            showCanvasZoomSlot={mobilePalette || (!isActuallyMobile && !isMobile)}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onComponentDrag={onComponentDrag}
            onComponentAdd={onComponentAdd}
          />
        )}
      </div>
    </div>
  );

  // На мобильных устройствах возвращаем содержимое для использования в Sheet из editor.tsx
  if (!mobilePalette && (isActuallyMobile || isMobile)) {
    return <>{sidebarContent}</>;
  }

  // Десктопная версия
  return (
    <aside data-node-palette data-compact-palette={currentTab === 'elements' || floatingProjects || undefined} data-floating-projects={floatingProjects || undefined}
      data-search-open={paletteSearchOpen || undefined}
      className={`w-full bg-background flex flex-col overflow-hidden ${fitPalette ? 'max-h-full' : 'h-full'}`}>
      {sidebarContent}
    </aside>
  );
}
