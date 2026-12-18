/**
 * @fileoverview Редактор бота с адаптивными панелями и открытием свойств из меню узла.
 *
 * Этот компонент предоставляет основной интерфейс для создания и редактирования
 * телеграм-ботов с использованием визуального редактора узлов.
 *
 * @module Editor
 */

import { useCodeGenerator as useCodeGeneratorServer } from '@/components/editor/code/hooks';
import { useCodeWorkspaceActivity } from './editor/hooks/use-code-workspace-activity';
import { disconnectHttpErrorPort } from '@/components/editor/canvas/canvas-node/http-routing-connections';
import { setLoopTarget } from '@/components/editor/canvas/canvas-node/loop-connections';
import type { CodeFormat } from '@/components/editor/code/hooks';
import { AppSidebar } from '@/components/editor/app-sidebar';
import { StartPet } from '@/components/editor/no-projects/StartPet';
import { useSidebarState } from '@/components/editor/app-sidebar/hooks/use-sidebar-state';
import { ComponentsSidebar } from '@/components/editor/sidebar/components-sidebar';
import { PaletteRequestProvider } from '@/components/editor/sidebar/palette-request';
import { PropertiesPanel } from '@/components/editor/properties/components/main/properties-panel';
import { Canvas } from '@/components/editor/canvas/canvas/canvas';
import { BotLayout } from '@/components/editor/bot/panel/BotLayout';
import { BotControl } from '@/components/editor/bot/bot-control';
import { migrateAllKeyboardLayouts } from './editor/utils/keyboard-migration';
import { getSheetIdFromUrl, getNodeIdFromUrl, syncEditorUrlParams } from './editor/utils/editor-url-params';
import { useTerminalLogNavigation } from '@/components/editor/terminal/use-terminal-log-navigation';
import { findSheetIdByNodeId } from './editor/utils/find-sheet-by-node-id';
import { useEditorNodeUrl } from './editor/hooks/use-editor-node-url';
import { usePortalNavigation } from './editor/hooks/use-portal-navigation';
import { createActionHistoryItem } from './editor/utils/action-logger';
import type { ActionType, PreviousEditorTab, ActionHistoryItem, EditorTab } from './editor/types';
import { useProjectLoader } from './editor/hooks/use-project-loader';
import { preserveLocalSheet } from './editor/hooks/preserve-local-sheet';
import { useTabNavigation } from './editor/hooks/use-tab-navigation';
import { useLayoutManager as useFlexibleLayoutManager } from './editor/hooks/use-layout-management';
import { useNodeHandlers } from './editor/hooks/use-node-handlers';
import { useEditorNodeDeletion } from './editor/hooks/use-editor-node-deletion';
import { useEditorHttpStatusBranch } from './editor/hooks/use-editor-http-status-branch';
import { useButtonHandlers } from './editor/hooks/use-button-handlers';
import {
  useSheetHandlers,
  useEditorUIStates,
  useSheetStates,
  useCodeStates,
  useMobileHandlers,
  useCodePanelHandlers,
} from '@/pages/editor/hooks';
import { useProjectReset } from '@/pages/editor/hooks/use-project-reset';
import { useNodeFocus } from '@/pages/editor/hooks/use-node-focus';
import { placeCollectionNode } from '@/components/editor/api-collections/canvas-placement';
import { collectionPlacementViewport } from '@/components/editor/api-collections/canvas-placement-viewport';
import { useDialogPanel } from '@/pages/editor/hooks/use-dialog-panel';
import { useProjectNavigation } from '@/pages/editor/hooks/use-project-navigation';
import { SaveTemplateModal } from '@/components/editor/header/components/save-template-modal';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';

import { UserMessagesLiveProvider } from '@/components/editor/database/user-database/contexts/user-messages-live-context';
import { CanvasZoomSlotProvider } from '@/components/editor/canvas/canvas-zoom-slot';
import type { AttachTarget } from '@/components/editor/files';
import {
  AgentTokensPanel,
  AnalyticsPanel,
  BroadcastPanel,
  CodeEditorArea,
  CodePanel,
  DialogPanel,
  DialogsTabContent,
  FilesTabPage,
  LazyPanelFallback,
  ReadmePreview,
  TablesPanel,
  TerminalPanel,
  UserDatabasePanel,
  UserDetailsPanel,
  VersionsPanel,
} from './editor/lazy-panels';
import { ProjectNotFound } from '@/components/editor/project-not-found';
import { ProjectLoadFailure } from '@/components/editor/project-load-error';
import { AdaptiveHeader } from '@/components/editor/header/adaptive-header';
import { useArchiveProjectMutation } from '@/components/editor/sidebar/hooks/use-archive-project-mutation';
import { useProjectsQuery, type BotProjectWithArchive } from '@/components/editor/sidebar/hooks/use-projects-query';
import { AdaptiveLayout } from '@/components/layout/adaptive-layout';
import { FlexibleLayout } from '@/components/layout/flexible/flexible-layout';
import { LayoutManager, useLayoutManager } from '@/components/layout/layout-manager';
import { SimpleLayoutCustomizer } from '@/components/layout/simple-layout-customizer';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { MobilePropertiesSheet } from '@/pages/editor/components/mobile/mobile-properties-sheet';
import { CanvasViewToggle } from '@/pages/editor/components/canvas-view-toggle';
import { useCanvasView } from '@/pages/editor/hooks/use-canvas-view';
import { StagingBar, useEditorAutosave, useStagingBar } from '@/components/editor/staging';
import { ProjectSaveConflictAlert } from '@/components/editor/staging/ProjectSaveConflictAlert';
import { invalidateBotStatusQueries } from '@/components/editor/bot/invalidate-bot-status-queries';
import { useBotEditor } from '@/components/editor/canvas/canvas/use-bot-editor';
import { useMoveNodeToSheet } from '@/components/editor/canvas/canvas/use-move-node-to-sheet';
import { useIsMobile } from '@/components/editor/header/hooks/use-mobile';
import { useToast } from '@/hooks/use-toast';
import { ClipboardPaste, Copy, Scissors } from 'lucide-react';
import { copyTextToClipboard } from '@/utils/copy-text';
import { useCanvasSync } from '@/hooks/use-canvas-sync';
import { useTelegramAuth } from '@/components/editor/header/hooks/use-telegram-auth';
import type { CanvasActor } from '@shared/canvas-sync/canvas-actor';
import type { CanvasSyncMessage } from '@shared/canvas-sync/canvas-sync-message';
import { isSavedProjectReceipt, preferNewerProject, rollbackProjectList } from './editor/utils/project-cache-revision';
import { apiRequest } from '@/queryClient';
import { SheetsManager } from '@/utils/sheets/sheets-manager';
import { sheetForEditor } from './editor/utils/sheet-for-editor';
import { clearKeyboardNodeId } from '@/components/editor/canvas/canvas-node/keyboard-connection';
import { BotData, BotDataWithSheets, BotProject, UserBotData } from '@shared/schema';
import type { ComponentDefinition, Node } from '@shared/schema';
import { nanoid } from 'nanoid';
import { generateButtonId } from '@/utils/generate-button-id';
import { buildInvoiceWithPayKeyboard } from '@/components/editor/properties/utils/create-invoice-with-keyboard';
import {
  findInvoiceHostForKeyboard,
  findPayButtonOnKeyboard,
} from '@/components/editor/properties/utils/invoice-pay-connection';
import { applyTemplateLayout } from '@/utils/hierarchical-layout';
import { AdminProjectBanner } from '@/components/admin/admin-project-banner';

/**
 * Компонент редактора бота
 *
 * Основной компонент, предоставляющий интерфейс для создания и редактирования
 * телеграм-ботов с использованием визуального редактора узлов.
 *
 * @returns {JSX.Element} Компонент редактора бота
 */
export default function Editor() {
  // Используем useLocation для получения текущего пути
  const [location, setLocation] = useLocation();

  /** Признак открытия проекта из административной панели */
  const isAdminEditor = location.startsWith('/admin/projects/');

  /**
   * ID проекта, извлеченный из URL
   * @type {number|null}
   */
  const projectId = (() => {
    const match = location.match(/^\/admin\/projects\/(\d+)/) || location.match(/^\/editor\/(\d+)/) || location.match(/^\/projects\/(\d+)/);
    return match ? parseInt(match[1]) : null;
  })();

  /**
   * Текущая выбранная вкладка в интерфейсе редактора.
   * Инициализируется из query-параметра ?tab= в URL.
   * @type {EditorTab}
   */
  const [currentTab, setCurrentTab] = useState<EditorTab>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('log')) return 'terminal';
    const tab = params.get('tab');
    /** Временный список доступных вкладок без раздела рассылок. */
    const validTabs: EditorTab[] = ['editor', 'export', 'bot', 'terminal', 'users', 'dialogs', 'analytics', 'tables', 'files', 'versions', 'agent'];
    if (tab && validTabs.includes(tab as EditorTab)) {
      return tab as EditorTab;
    }
    return 'editor';
  });

  /** Пользователь для автоматического открытия в диалогах (при переходе из таблицы) */
  const [pendingDialogUser, setPendingDialogUser] = useState<any>(null);

  /**
   * Флаг отображения модального окна сохранения сценария
   * @type {boolean}
   */
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);

  // Определяем мобильное устройство
  const isMobile = useIsMobile();
  /** Раскрытый список на холсте не должен открывать полноэкранную панель при расширении окна. */
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  /** Состояние свёрнутости левого сайдбара */
  const { isCollapsed, toggleCollapsed } = useSidebarState();

  /**
   * Флаг автоматического создания кнопок при добавлении соединений
   * @type {boolean}
   */
  const [] = useState(true);

  /**
   * Идентификатор выбранного токена на вкладке базы пользователей.
   * Инициализируется из query-параметра ?bot= в URL.
   * @type {number|null}
   */
  const [selectedDatabaseTokenId, setSelectedDatabaseTokenId] = useState<number | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const bot = params.get('bot');
    return bot ? parseInt(bot, 10) || null : null;
  });

  /**
   * Флаг использования гибкого макета
   * @type {boolean}
   */
  const [useFlexibleLayout] = useState(true);

  /** Триггер для принудительного fitToContent после применения шаблона */
  const [fitTrigger, setFitTrigger] = useState(0);

  /**
   * Подавление авто-FIT камеры на время remote/agent-синхронизации.
   * Удалённые правки (коллаборатор, ИИ-агент, наши db_*-операции) меняют состав
   * узлов листа, но НЕ должны дёргать вид пользователя. Флаг включается на время
   * применения remote-данных и снимается по таймеру.
   */
  const [suppressRemoteAutoFit, setSuppressRemoteAutoFit] = useState(false);
  /** Таймер снятия флага подавления авто-FIT после remote-апдейта */
  const suppressRemoteAutoFitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** ID узла для фокусировки на канвасе */
  const {
    focusNodeId,
    highlightNodeId,
    focusButtonId,
    setHighlightNodeId,
    handleNodeFocus,
  } = useNodeFocus();

  // Хуки состояний
  const {
    isLoadingTemplate,
    showLayoutManager,
    showMobileProperties,
    showMobileSidebar,
    setIsLoadingTemplate,
    setShowLayoutManager,
    setShowMobileProperties,
    setShowMobileSidebar,
  } = useEditorUIStates();

  // Хук состояний листов
  const {
    botDataWithSheets,
    currentNodeSizes,
    actionHistory,
    lastLoadedProjectId,
    hasLocalChanges,
    setBotDataWithSheets,
    setCurrentNodeSizes,
    setActionHistory,
    setLastLoadedProjectId,
    setHasLocalChanges,
  } = useSheetStates();

  /** Отличает ещё не загруженный проект от загруженного проекта без листов. */
  const hasLoadedSheets = botDataWithSheets !== null;
  // Синхронизация вкладки, бота и активного листа с URL query-параметрами
  useEffect(() => {
    const options: Parameters<typeof syncEditorUrlParams>[0] = {
      tab: currentTab,
      bot: selectedDatabaseTokenId,
    };
    /** Загруженный пустой снимок очищает старый параметр, начальная загрузка сохраняет deep link. */
    if (hasLoadedSheets) {
      options.sheet = botDataWithSheets?.activeSheetId ?? null;
    }
    syncEditorUrlParams(options);
  }, [currentTab, selectedDatabaseTokenId, botDataWithSheets?.activeSheetId, hasLoadedSheets]);

  // Хук состояний кода
  const {
    selectedFormat,
    theme,
    areAllCollapsed,
    showFullCode,
    codeEditorVisible,
    codePanelVisible,
    editorRef,
    setSelectedFormat,
    setTheme,
    setAreAllCollapsed,
    setShowFullCode,
    setCodeEditorVisible,
    setCodePanelVisible,
  } = useCodeStates();

  /** Черновик редактора JSON принадлежит проекту, в котором его изменили. */
  const [jsonDraft, setJsonDraft] = useState<{
    /** Идентификатор проекта исходного сценария. */
    projectId: number;
    /** Содержимое редактора до применения изменений. */
    text: string;
  } | null>(null);
  /** Флаг программного сброса редактора — игнорируем onChange во время setValue */
  const isResettingEditorRef = useRef(false);

  /**
   * Обрабатывает смену формата кода, сбрасывая редактируемый JSON
   * @param format - Новый формат кода
   */
  const handleFormatChange = useCallback((format: CodeFormat) => {
    setSelectedFormat(format);
    setJsonDraft(null);
  }, [setSelectedFormat]);

  // Хук обработчиков мобильных панелей
  const {
    handleOpenMobileSidebar,
    handleOpenMobileProperties,
  } = useMobileHandlers({ setShowMobileSidebar, setShowMobileProperties });

  /** Номер локальной правки защищает черновик от запоздалого ответа сохранения. */
  const draftEditRef = useRef(0);
  /** JSON применён в том же событии, что и явное сохранение. */
  const appliedJsonRef = useRef<BotDataWithSheets | null>(null);
  useLayoutEffect(() => { appliedJsonRef.current = null; }, [botDataWithSheets]);
  const [draftRevision, setDraftRevision] = useState(0);
  /** Привязывает сохранение к проекту и версии, с которой был загружен холст. */
  const draftBaseRef = useRef<{ id: number; revision: number } | null>(null);
  const activeSaveProjectRef = useRef<number | undefined>(undefined);
  const saveInFlightRef = useRef(new Set<number>());
  const conflictRef = useRef<number | undefined>(undefined);
  const [saveConflict, setSaveConflict] = useState<{ projectId: number; source: 'remote-change' | 'save-conflict' } | null>(null);

  // Обработчик логирования действий
  const handleActionLog = useCallback((type: string, description: string) => {
    setActionHistory((prevHistory: ActionHistoryItem[]) => [createActionHistoryItem(type as ActionType, description), ...prevHistory].slice(0, 50));
    setHasLocalChanges(true);
    setDraftRevision(++draftEditRef.current);
  }, [setActionHistory, setHasLocalChanges]);

  // Callback для получения размеров узлов
  const handleNodeSizesChange = useCallback((nodeSizes: Map<string, { width: number; height: number }>) => {
    setCurrentNodeSizes(nodeSizes);
  }, [setCurrentNodeSizes]);

  // Управление макетом через хук
  const {
    flexibleLayoutConfig,
    setFlexibleLayoutConfig,
    handleToggleHeader,
    handleToggleSidebar,
    handleToggleProperties,
    handleToggleCanvas
  } = useFlexibleLayoutManager(isMobile, currentTab);

  const { config: layoutConfig, updateConfig: updateLayoutConfig, resetConfig: resetLayoutConfig, applyConfig: applyLayoutConfig } = useLayoutManager();
  const { toast } = useToast();
  const { user: localUser } = useTelegramAuth();
  const queryClient = useQueryClient();
  /** Актор последней удалённой синхронизации холста (коллаборатор / агент) */
  const [remoteSyncActor, setRemoteSyncActor] = useState<CanvasActor | null>(null);
  const remoteSyncDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * Время (ms), до которого входящие canvas-sync не должны выставлять hasLocalChanges.
   * Используется при удалённом сбросе, чтобы запоздавший data-sync не вернул плашку.
   */
  const suppressLocalChangesUntilRef = useRef<number>(0);
  /**
   * Ref-зеркало функции рассылки сигнала сброса/сохранения.
   * Нужен потому что updateProjectMutation объявлена раньше useCanvasSync (TDZ).
   */
  const broadcastResetFnRef = useRef<((kind: 'reset' | 'saved') => void) | null>(null);

  // Хук обработчиков диалогов
  const {
    selectedDialogUser,
    selectedUserDetails,
    handleCloseDialogPanel,
    handleCloseUserDetailsPanel,
    handleSelectDialogUser,
    handleSelectUserDetails,
    handleOpenDialogPanel,
    handleOpenUserDetailsPanel,
  } = useDialogPanel({ setFlexibleLayoutConfig });

  // Хук состояний вкладок
  const [, setPreviousTab] = useState<PreviousEditorTab>('editor');

  // Хук обработчиков кодовых панелей
  const {
    handleToggleCodePanel,
    handleOpenCodePanel,
    handleCloseCodePanel,
    handleToggleCodeEditor,
  } = useCodePanelHandlers({
    setCodePanelVisible,
    setCodeEditorVisible,
    currentTab,
    setFlexibleLayoutConfig,
    codeEditorVisible,
  });

  /**
   * Мутация для обновления проекта
   *
   * Используется для сохранения изменений в проекте на сервере
   */
  const updateProjectMutation = useMutation({
    mutationFn: async (params: { restartOnUpdate?: boolean; newName?: string; commitMessage?: string; draftEdit?: number; data?: BotDataWithSheets } = {}) => {
      if (!activeProject?.id) {
        console.warn('Cannot save: activeProject or ID is undefined');
        return;
      }

      // Всегда используем текущие данные с холста для сохранения
      let projectData;

      if (params.data) {
        projectData = params.data;
      } else if (botDataWithSheets) {
        // Обновляем активный лист текущими данными холста
        const currentCanvasData = getBotData();
        const activeSheetId = botDataWithSheets.activeSheetId;
        const updatedSheets = botDataWithSheets.sheets.map(sheet =>
          sheet.id === activeSheetId
            ? { ...sheet, nodes: currentCanvasData.nodes, updatedAt: new Date() }
            : sheet
        );

        projectData = {
          ...botDataWithSheets,
          sheets: updatedSheets
        };
      } else {
        // Если нет формата с листами, используем текущие данные холста
        projectData = getBotData();
      }

      // Additional safety check before making the API request
      const projectId = activeProject.id;
      if (!projectId) {
        throw new Error('Project ID is required for update');
      }

      return apiRequest('PUT', `/api/projects/${projectId}`, {
        data: projectData,
        restartOnUpdate: params.restartOnUpdate || false,
        // Передаём новое имя если оно было указано при вызове мутации
        ...(params.newName ? { name: params.newName } : {}),
        /** Сохраняем прочитанную ревизию для всех пользователей, включая обычный редактор. */
        ...(draftBaseRef.current?.id === projectId ? { expectedRevision: draftBaseRef.current.revision }
          : Number.isSafeInteger(activeProject.revision) ? { expectedRevision: activeProject.revision }
          : isAdminEditor && activeProject.updatedAt ? { expectedUpdatedAt: activeProject.updatedAt } : {}),
        // Непустая заметка превращает снимок в постоянный ручной чекпоинт
        ...(params.commitMessage ? { commitMessage: params.commitMessage } : {}),
      });
    },
    onMutate: async (_variables) => {
      if (!activeProject?.id) return;

      // Отменяем текущие запросы для предотвращения race condition
      await queryClient.cancelQueries({ queryKey: ['/api/projects'] });
      await queryClient.cancelQueries({ queryKey: [`/api/projects/${activeProject.id}`] });
      await queryClient.cancelQueries({ queryKey: ['/api/projects/list'] });

      // Сохраняем предыдущие значения для отката
      const previousProjects = queryClient.getQueryData<BotProject[]>(['/api/projects']);
      const previousProject = queryClient.getQueryData<BotProject>([`/api/projects/${activeProject.id}`]);
      const previousList = queryClient.getQueryData<Array<Omit<BotProject, 'data'>>>(['/api/projects/list']);

      // Используем botDataWithSheets напрямую (он уже содержит текущие данные активного листа)
      // так как onMutate вызывается после обновления локального состояния в обработчиках листов
      const optimisticProjectData = botDataWithSheets || activeProject.data;

      const optimisticProject: BotProject = {
        ...activeProject,
        // Используем переданное новое имя если есть, иначе текущее
        name: _variables?.newName ?? activeProject.name,
        data: optimisticProjectData,
        updatedAt: new Date()
      };

      // Оптимистично обновляем кеш
      queryClient.setQueryData<BotProject>([`/api/projects/${activeProject.id}`], optimisticProject);

      if (previousProjects) {
        const updatedProjects = previousProjects.map(p =>
          p.id === activeProject.id ? optimisticProject : p
        );
        queryClient.setQueryData<BotProject[]>(['/api/projects'], updatedProjects);
      }

      if (previousList) {
        const updatedList = previousList.map(p =>
          p.id === activeProject.id ? { ...p, updatedAt: optimisticProject.updatedAt } : p
        );
        queryClient.setQueryData<Array<Omit<BotProject, 'data'>>>(['/api/projects/list'], updatedList);
      }

      // Возвращаем контекст для отката
      return { previousProjects, previousProject, previousList, projectId: activeProject.id };
    },
    onSuccess: async (_updatedProject, variables) => {
      /** Принимаем новую ревизию немедленно, до асинхронной инвалидации запросов. */
      if (!isSavedProjectReceipt(_updatedProject)) {
        toast({ title: 'Сохранение не подтверждено', description: 'Перечитайте проект перед повтором. Локальные изменения сохранены в редакторе.', variant: 'destructive' });
        return;
      }
      queryClient.setQueryData<BotProject>([`/api/projects/${_updatedProject.id}`], old => preferNewerProject(old, _updatedProject));
      /** Поздний ответ другого проекта не снимает его локальный черновик после переключения. */
      if (_updatedProject.id !== activeSaveProjectRef.current) return;
      if (conflictRef.current !== _updatedProject.id) {
        draftBaseRef.current = { id: _updatedProject.id, revision: _updatedProject.revision };
        if (variables?.draftEdit === draftEditRef.current) {
          setHasLocalChanges(false);
          setRemoteSyncActor(null);
          broadcastResetFnRef.current?.('saved');
        }
      }
      if (variables?.restartOnUpdate && activeProject?.id) {
        invalidateBotStatusQueries(queryClient, activeProject.id);
      }

      // Инвалидируем кеш для загрузки актуальных данных с сервера
      if (activeProject?.id) {
        await queryClient.invalidateQueries({
          queryKey: [`/api/projects/${activeProject.id}`],
          exact: true
        });
        // Обновляем список версий — после сохранения мог появиться новый снимок
        queryClient.invalidateQueries({
          queryKey: ['/api/projects', activeProject.id, 'versions'],
        });
      }
    },
    onError: (_error, _variables, context) => {
      // Откатываем изменения при ошибке
      if (context?.previousProjects) {
        queryClient.setQueryData<BotProject[]>(['/api/projects'], current => rollbackProjectList(current, context.previousProjects!));
      }
      if (context?.previousProject && context.projectId) {
        queryClient.setQueryData<BotProject>([`/api/projects/${context.projectId}`], current => preferNewerProject(current, context.previousProject!));
      }
      if (context?.previousList) {
        queryClient.setQueryData<Array<Omit<BotProject, 'data'>>>(['/api/projects/list'], current => rollbackProjectList(current, context.previousList!));
      }

      if ((_error as { code?: string })?.code === 'PROJECT_CONFLICT') {
        if (context?.projectId && activeSaveProjectRef.current === context.projectId) {
          conflictRef.current = context.projectId;
          setSaveConflict({ projectId: context.projectId, source: 'save-conflict' });
        }
        return;
      }
      toast({
        title: "Ошибка сохранения",
        description: "Не удалось сохранить проект",
        variant: "destructive",
      });
    }
  });

  // Загрузка проекта через хук
  const {
    currentProject,
    firstProject,
    isProjectNotFound: projectNotFound,
    isProjectLoadError: projectLoadError
  } = useProjectLoader({ projectId });

  // Активный проект
  const activeProject = projectId ? currentProject : firstProject;
  const editedJsonContent = jsonDraft && jsonDraft.projectId === activeProject?.id ? jsonDraft.text : '';
  /** Привязывает правку к открытому проекту для применения и выгрузки его JSON. */
  const setEditedJsonContent = useCallback((text: string) => {
    setJsonDraft(text && activeProject?.id ? { projectId: activeProject.id, text } : null);
  }, [activeProject?.id]);
  activeSaveProjectRef.current = activeProject?.id;
  const { mutateAsync: persistProject } = updateProjectMutation;

  /**
   * Сохраняет только один снимок проекта за раз.
   * @param options - Параметры явного сохранения.
   * @returns Подтверждённый исход попытки либо конфликт.
   */
  const saveProject = useCallback(async (options: { restartOnUpdate?: boolean; newName?: string; commitMessage?: string; data?: BotDataWithSheets;
    /** Передаёт временную ошибку планировщику автосохранения. */
    autosaveAttempt?: boolean;
  } = {}) => {
    const id = activeProject?.id;
    if (!id || activeSaveProjectRef.current !== id || lastLoadedProjectId !== id) return 'failed' as const;
    if (conflictRef.current === id) return 'conflict' as const;
    if (saveInFlightRef.current.has(id)) return 'failed' as const;
    saveInFlightRef.current.add(id);
    try {
      const receipt = await persistProject({ ...options, data: options.data ?? appliedJsonRef.current ?? undefined, draftEdit: draftEditRef.current });
      return isSavedProjectReceipt(receipt) ? 'saved' as const : 'failed' as const;
    } catch (error) {
      if ((error as { code?: string })?.code === 'PROJECT_CONFLICT') return 'conflict' as const;
      if (options.autosaveAttempt) throw error;
      return 'failed' as const;
    } finally {
      saveInFlightRef.current.delete(id);
    }
  }, [activeProject?.id, lastLoadedProjectId, persistProject]);

  /** Открыть терминал по постоянной ссылке ?log=&bot= */
  const openTerminalTab = useCallback(() => setCurrentTab('terminal'), []);
  useTerminalLogNavigation({
    projectId: activeProject?.id,
    onOpenTerminalTab: openTerminalTab,
  });

  /** Сохраняет бота из постоянной ссылки при первой загрузке проекта. */
  const databaseScopeProject = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!activeProject?.id) return;
    if (databaseScopeProject.current !== undefined && databaseScopeProject.current !== activeProject.id) {
      setSelectedDatabaseTokenId(null);
    }
    databaseScopeProject.current = activeProject.id;
  }, [activeProject?.id]);

  // Загрузка пользователей для вкладки "Пользователи"
  useQuery<UserBotData[]>({
    queryKey: [`/api/projects/${activeProject?.id}/users`],
    enabled: !!activeProject?.id && currentTab === 'users',
    staleTime: 0,
    gcTime: 0,
  });

  /**
   * Эффект для сброса панелей при переключении на вкладку "Пользователи"
   * Панели открываются только по кнопке в таблице
   */
  useEffect(() => {
    if (currentTab === 'users') {
      handleCloseDialogPanel();
      handleCloseUserDetailsPanel();
    }
  }, [currentTab]);

  /** До загрузки листов выбранного проекта генератор читает его сохранённый сценарий. */
  const projectGraph = lastLoadedProjectId === activeProject?.id ? botDataWithSheets ?? activeProject?.data : activeProject?.data;
  /** Скрытые области не подключают генератор к изменениям большого графа проекта. */
  const codeWorkspace = useCodeWorkspaceActivity({
    currentTab, useFlexibleLayout, elements: flexibleLayoutConfig.elements, codePanelVisible, codeEditorVisible, hideSidePanels: isMobile,
  }, projectGraph as BotData | undefined);
  const { codeContent: generatedCodeContent, isLoading: isCodeLoading, loadContent, setCodeContent } = useCodeGeneratorServer({
    botData: codeWorkspace.botData,
    projectName: activeProject?.name || 'project',
    userDatabaseEnabled: activeProject?.userDatabaseEnabled === 1,
    projectId: activeProject?.id || null,
    mode: 'server',
    enabled: codeWorkspace.enabled,
  });

  // Определение и отслеживание темы приложения
  useEffect(() => {
    const checkTheme = () => {
      const isDark = document.documentElement.classList.contains('dark');
      setTheme(isDark ? 'dark' : 'light');
    };

    checkTheme();

    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });

    return () => observer.disconnect();
  }, []);

  /** Загружает выбранный файл и при прямом открытии вкладки кода после получения проекта. */
  useEffect(() => {
    if (activeProject?.id && codeWorkspace.enabled) {
      loadContent(selectedFormat);
    }
  }, [activeProject?.id, codeWorkspace.enabled, selectedFormat, loadContent]);

  // Получение текущего содержимого кода для выбранного формата
  const getCurrentContent = () => generatedCodeContent[selectedFormat] || '';

  const content = getCurrentContent();

  // Отображаемый контент (без обрезки)
  const displayContent = useMemo(() => {
    return content;
  }, [content]);

  /**
   * Эффект: когда editedJsonContent сброшен в '' (после применения JSON),
   * обновляем Monaco Editor актуальным displayContent.
   * Это гарантирует что редактор показывает применённые данные.
   */
  useEffect(() => {
    if (codeWorkspace.enabled && editedJsonContent === '' && selectedFormat === 'json' && editorRef.current) {
      isResettingEditorRef.current = true;
      editorRef.current.setValue(displayContent);
      // Снимаем флаг после того как Monaco обработает setValue
      setTimeout(() => { isResettingEditorRef.current = false; }, 0);
    }
  }, [editedJsonContent, selectedFormat, displayContent, codeWorkspace.enabled]);

  // Статистика кода для отображения информации о структуре (считается от отображаемого контента)
  const codeStats = useMemo(() => {
    const displayLines = displayContent.split('\n');
    return {
      totalLines: displayLines.length,
      truncated: false,
      functions: (displayContent.match(/^def |^async def /gm) || []).length,
      classes: (displayContent.match(/^class /gm) || []).length,
      comments: (displayContent.match(/^[^#]*#/gm) || []).length
    };
  }, [displayContent]);

  // Determine if we're still loading



  const {
    nodes,
    selectedNodeId,
    setSelectedNodeId,
    addNode,
    updateNode,
    duplicateNode: _duplicateNode,
    updateNodeData,
    addButton,
    updateButton,
    deleteButton,
    updateNodes,
    setBotData,
    getBotData,
    undo,
    redo,
    canUndo,
    canRedo,
    copyToClipboard,
    pasteFromClipboard,
    hasClipboardData,
    isNodeBeingDragged,
    setIsNodeBeingDragged,
    saveToHistory,
    cancelHistorySnapshot,
    undoSteps,
  } = useBotEditor(undefined, `${activeProject?.id ?? 'loading'}:${botDataWithSheets?.activeSheetId ?? ''}`);

  // Вычисляем selectedNode из selectedNodeId и nodes
  const selectedNode = nodes.find(node => node.id === selectedNodeId) || null;

  /**
   * Цель прикрепления для вкладки «Файлы»: выбранная нода (единый формат
   * attachedMedia, множественный режим). null — прикрепление недоступно (Req 3.7).
   */
  const filesAttachTarget: AttachTarget | null = selectedNode
    ? {
        nodeId: selectedNode.id,
        nodeLabel: ((selectedNode.data?.messageText as string | undefined)?.slice(0, 30)) || selectedNode.id,
        field: 'attachedMedia',
        multi: true,
      }
    : null;

  // Реактивно открываем/закрываем панель свойств при выборе/снятии выбора узла
  // useLayoutEffect — синхронно до отрисовки, чтобы не было мигания пустой панели
  useLayoutEffect(() => {
    if (currentTab !== 'editor') return;
    setFlexibleLayoutConfig(prev => ({
      ...prev,
      elements: prev.elements.map(el => {
        if (el.id !== 'properties') return el;

        const nextVisible = !!selectedNodeId;
        return el.visible === nextVisible ? el : { ...el, visible: nextVisible };
      })
    }));
  }, [selectedNodeId, currentTab, setFlexibleLayoutConfig]);

  // Сбрасываем состояние при смене проекта
  useProjectReset({
    activeProjectId: activeProject?.id,
    setBotDataWithSheets,
    setHasLocalChanges,
  });

  // Обработчик обновления данных листов
  const handleBotDataUpdate = useCallback((updatedData: BotDataWithSheets) => {
    // Синхронизируем активный лист с системой редактора
    const activeSheet = SheetsManager.getActiveSheet(updatedData);
    if (activeSheet) {
      // Применяем миграции и получаем итоговые узлы (без автоиерархии)
      // preserveSelection=true — не сбрасываем выделение при remote sync
      const migratedNodes = setBotData(sheetForEditor(updatedData.sheets, activeSheet), undefined, currentNodeSizes, true, true);

      /** Отметки переноса нужны и при неизменном числе узлов. */
      setBotDataWithSheets({
        ...updatedData,
        sheets: updatedData.sheets.map(sheet =>
          sheet.id === activeSheet.id ? { ...sheet, nodes: migratedNodes } : sheet
        ),
      });
    } else {
      setBotDataWithSheets(updatedData);
    }
  }, [setBotData, currentNodeSizes, setBotDataWithSheets]);

  /**
   * Обёртка обновления данных для REMOTE/AGENT-синхронизации.
   * Подавляет авто-FIT камеры на короткое окно, чтобы смена состава узлов от
   * коллаборатора/ИИ-агента не дёргала вид пользователя во время его работы.
   * Авто-FIT остаётся активным для смены листа, шаблона и первой загрузки.
   * @param updatedData - Данные бота из remote-источника
   */
  const handleRemoteBotDataUpdate = useCallback((updatedData: BotDataWithSheets) => {
    setSuppressRemoteAutoFit(true);
    if (suppressRemoteAutoFitTimerRef.current) {
      clearTimeout(suppressRemoteAutoFitTimerRef.current);
    }
    suppressRemoteAutoFitTimerRef.current = setTimeout(() => {
      setSuppressRemoteAutoFit(false);
      suppressRemoteAutoFitTimerRef.current = null;
    }, 600);
    /** Удалённые правки обновляют содержимое, сохраняя навигацию именно этой вкладки. */
    const localData = preserveLocalSheet(updatedData, getSheetIdFromUrl(), botDataWithSheets?.activeSheetId);
    /** Удаление последнего листа не оставляет на экране узлы удалённого сценария. */
    if (!localData.sheets.length) setBotData({ nodes: [] }, undefined, undefined, true);
    handleBotDataUpdate(localData);
  }, [handleBotDataUpdate, botDataWithSheets?.activeSheetId, setBotData]);

  /**
   * Применяет подтверждённую ревизию и показывает автора удалённого изменения.
   * @param msg - Снимок от другой вкладки или сервера.
   */
  const handleRemoteCanvasSync = useCallback((msg: CanvasSyncMessage) => {
    /** Полученный снимок остаётся удалённым, даже если автор ещё не сохранил его. */
    if (activeProject?.id && (Number.isSafeInteger(msg.revision) || msg.actor?.kind === 'agent')) {
      if (Number.isSafeInteger(msg.revision)) {
        draftBaseRef.current = { id: activeProject.id, revision: msg.revision! };
        queryClient.setQueryData<BotProject>([`/api/projects/${activeProject.id}`], old => old
          ? preferNewerProject(old, { ...old, data: msg.data, revision: msg.revision! }) : old);
      } else {
        void queryClient.invalidateQueries({ queryKey: [`/api/projects/${activeProject.id}`], exact: true });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/projects', activeProject.id, 'versions'] });
    }
    if (!msg.actor || Date.now() < suppressLocalChangesUntilRef.current) return;
    setRemoteSyncActor(msg.actor);
    if (remoteSyncDismissTimerRef.current) {
      clearTimeout(remoteSyncDismissTimerRef.current);
    }
    remoteSyncDismissTimerRef.current = setTimeout(() => {
      setRemoteSyncActor(null);
    }, 12_000);
  }, [activeProject?.id, queryClient]);

  const dismissRemoteCanvasSync = useCallback(() => {
    setRemoteSyncActor(null);
    if (remoteSyncDismissTimerRef.current) {
      clearTimeout(remoteSyncDismissTimerRef.current);
    }
  }, []);

  /**
   * Откатывает локальные изменения к сохранённой на сервере версии проекта.
   * Берёт данные из кэша React Query, восстанавливает листы, очищает флаг и историю.
   * Используется как при ручном сбросе, так и при удалённом сигнале сброса.
   */
  const discardLocalChanges = useCallback(() => {
    if (activeProject?.id) {
      const savedProject = queryClient.getQueryData<BotProject>([`/api/projects/${activeProject.id}`]);
      const savedData = savedProject?.data as any;
      if (savedData && savedProject) {
        draftBaseRef.current = { id: savedProject.id, revision: savedProject.revision };
        conflictRef.current = undefined;
        setSaveConflict(null);
        draftEditRef.current++;
        let sheetsData: BotDataWithSheets;
        if (SheetsManager.isNewFormat(savedData)) {
          sheetsData = savedData;
        } else {
          sheetsData = SheetsManager.migrateLegacyData(savedData as BotData);
        }
        /** Refetch сохранённого снимка также не перенимает навигацию другой вкладки. */
        sheetsData = preserveLocalSheet(sheetsData, getSheetIdFromUrl(), botDataWithSheets?.activeSheetId);
        setBotDataWithSheets(sheetsData);
        const activeSheet = SheetsManager.getActiveSheet(sheetsData);
        if (activeSheet) {
          setBotData(sheetForEditor(sheetsData.sheets, activeSheet), undefined, undefined, true);
        } else {
          /** Пустой серверный снимок очищает также узлы текущего редактора. */
          setBotData({ nodes: [] }, undefined, undefined, true);
        }
      }
    }
    setHasLocalChanges(false);
    setActionHistory([]);
    setRemoteSyncActor(null);
  }, [activeProject?.id, queryClient, botDataWithSheets, setBotDataWithSheets, setBotData, setHasLocalChanges, setActionHistory]);

  /** Чистый холст принимает подтверждённую ревизию после обновления кэша. */
  useEffect(() => {
    const id = activeProject?.id;
    const base = draftBaseRef.current;
    if (!activeProject || !id || base?.id !== id || saveInFlightRef.current.has(id) || hasLocalChanges) return;
    if (activeProject.revision > base.revision) discardLocalChanges();
  }, [activeProject?.id, activeProject?.revision, hasLocalChanges, discardLocalChanges]);

  /**
   * Обрабатывает удалённый сигнал сброса/сохранения от другой вкладки/устройства.
   * 'reset' — откатывает изменения к серверной версии.
   * 'saved' — изменения сохранены: данные уже синхронизированы, лишь убираем плашку
   * и обновляем кэш проекта. В обоих случаях подавляем возврат плашки запоздавшим data-sync.
   * @param kind - Вид сигнала
   */
  const handleRemoteReset = useCallback((kind: 'reset' | 'saved') => {
    if (hasLocalChanges || conflictRef.current === activeProject?.id) return;
    suppressLocalChangesUntilRef.current = Date.now() + 2000;
    if (kind === 'reset') {
      discardLocalChanges();
      return;
    }
    // kind === 'saved': данные на холсте уже актуальны (синхронизированы),
    // просто убираем плашку и подтягиваем сохранённую версию в кэш
    setHasLocalChanges(false);
    setActionHistory([]);
    setRemoteSyncActor(null);
    if (activeProject?.id) {
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${activeProject.id}`] });
    }
  }, [discardLocalChanges, activeProject?.id, hasLocalChanges, queryClient, setHasLocalChanges, setActionHistory]);

  /**
   * Обрабатывает сигнал об изменении истории версий: инвалидирует react-query
   * запрос версий, чтобы открытая панель версий обновилась в реальном времени.
   */
  const handleVersionsChanged = useCallback(() => {
    if (activeProject?.id) {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', activeProject.id, 'versions'] });
    }
  }, [activeProject?.id, queryClient]);

  const { broadcastReset } = useCanvasSync({
    /** Отсекает старые live-снимки относительно уже загруженного проекта. */
    savedRevision: activeProject?.revision,
    /** Ревизия, на основе которой пользователь начал редактирование. */
    draftBaseRevision: draftBaseRef.current?.id === activeProject?.id ? draftBaseRef.current?.revision : undefined,
    /** Локальный черновик остаётся на своей ревизии и не перезаписывает новую запись агента. */
    hasLocalChanges,
    localDraftProjectId: hasLocalChanges && lastLoadedProjectId === activeProject?.id ? lastLoadedProjectId ?? undefined : undefined,
    onRemoteConflict: () => {
      if (!activeProject?.id || conflictRef.current === activeProject.id) return;
      conflictRef.current = activeProject.id;
      setSaveConflict({ projectId: activeProject.id, source: 'remote-change' });
    },
    projectId: activeProject?.id,
    botDataWithSheets,
    localUser,
    onRemoteUpdate: handleRemoteBotDataUpdate,
    onRemoteSync: handleRemoteCanvasSync,
    onRemoteReset: handleRemoteReset,
    onVersionsChanged: handleVersionsChanged,
    enabled: (currentTab === 'editor' || currentTab === 'versions') && !!activeProject?.id,
  });
  // Зеркалим broadcastReset в ref чтобы вызывать из onSuccess мутации (объявлена выше)
  broadcastResetFnRef.current = broadcastReset;

  /**
   * Применяет отредактированный JSON к данным бота.
   * После успешного применения сбрасывает editedJsonContent,
   * чтобы isDirty стал false и панель применения скрылась.
   * @param jsonString - Строка JSON для применения
   */
  const handleApplyJsonToBotData = useCallback((jsonString: string) => {
    try {
      const parsed = JSON.parse(jsonString) as BotDataWithSheets | BotData;
      if ((parsed as BotDataWithSheets).sheets) {
        appliedJsonRef.current = parsed as BotDataWithSheets;
        handleBotDataUpdate(parsed as BotDataWithSheets);
      } else if ((parsed as BotData).nodes) {
        const current = botDataWithSheets;
        if (!current) return;
        const updated: BotDataWithSheets = {
          ...current,
          sheets: current.sheets.map((sheet, i) =>
            i === 0 ? { ...sheet, nodes: (parsed as BotData).nodes } : sheet
          ),
        };
        appliedJsonRef.current = updated;
        handleBotDataUpdate(updated);
      }
      // Сбрасываем редактируемый контент — данные успешно применены
      setEditedJsonContent('');
      handleActionLog('update', 'Применён JSON сценария');
    } catch (e) {
      console.error('Ошибка применения JSON:', e);
    }
  }, [botDataWithSheets, handleBotDataUpdate, handleActionLog, setEditedJsonContent]);

  // Хук перемещения узла между листами
  const { moveNodeToSheet } = useMoveNodeToSheet(botDataWithSheets || undefined, handleBotDataUpdate);

  /**
   * Хук управления переключением режима просмотра (Холст / JSON)
   */
  const {
    canvasView,
    jsonContent,
    isDirty,
    jsonError,
    handleViewChange: handleViewChangeRaw,
    handleJsonChange: handleJsonChangeRaw,
    handleApplyJsonInPlace,
    handleResetJson,
  } = useCanvasView({
    botDataWithSheets,
    onApplyJson: handleApplyJsonToBotData,
  });

  /**
   * Обёртка над handleJsonChange — при первом изменении добавляет запись в историю действий
   * @param value - Новое содержимое JSON редактора
   */
  const handleJsonChange = useCallback((value: string) => {
    if (!isDirty) {
      handleActionLog('update', 'Изменён JSON сценария');
    } else {
      setDraftRevision(++draftEditRef.current);
    }
    handleJsonChangeRaw(value);
  }, [isDirty, handleJsonChangeRaw, handleActionLog]);

  /** Снимок помогает не затереть правки, внесённые во время запроса к буферу. */
  const jsonClipboardContext = useRef({ jsonContent, canvasView, currentTab, projectId: activeProject?.id });
  useEffect(() => {
    jsonClipboardContext.current = { jsonContent, canvasView, currentTab, projectId: activeProject?.id };
  }, [jsonContent, canvasView, currentTab, activeProject?.id]);

  /**
   * Копирует или вырезает весь текст либо заменяет его содержимым буфера.
   * @param action - Действие с буфером обмена.
   */
  const handleCanvasJsonClipboard = async (action: 'copy' | 'cut' | 'paste') => {
    const context = jsonClipboardContext.current;
    if (action === 'paste') {
      try {
        const text = await navigator.clipboard.readText();
        if (context !== jsonClipboardContext.current) return;
        if (!text) {
          toast({ title: 'В буфере обмена нет текста' });
          return;
        }
        if (text !== context.jsonContent) handleJsonChange(text);
        toast({ title: 'Текст вставлен' });
      } catch {
        toast({ title: 'Не удалось прочитать буфер обмена', variant: 'destructive' });
      }
      return;
    }

    if (!(await copyTextToClipboard(context.jsonContent))) {
      toast({ title: 'Не удалось скопировать JSON', variant: 'destructive' });
      return;
    }
    if (action === 'cut' && context === jsonClipboardContext.current) {
      handleJsonChange('');
      toast({ title: 'JSON вырезан' });
    } else {
      toast({ title: 'JSON скопирован' });
    }
  };

  /**
   * Обёртка над handleViewChange — при переходе в JSON разворачивает все блоки редактора
   * @param view - Новый режим просмотра
   */
  const handleViewChange = useCallback((view: import('@/pages/editor/components/canvas-view-toggle').CanvasView) => {
    if (view === 'json') setAreAllCollapsed(false);
    handleViewChangeRaw(view);
  }, [handleViewChangeRaw, setAreAllCollapsed]);

  // Универсальная панель изменений (staging bar)
  const stagingBar = useStagingBar({
    hasLocalChanges,
    actionHistory,
    remoteSyncActor,
    onSave: () => saveProject({}),
    onSaveWithNote: (note: string) => saveProject({ commitMessage: note }),
    onSaveAndRestart: () => {
      // Сохраняем проект с флагом restartOnUpdate — сервер перезапустит всех запущенных ботов
      saveProject({ restartOnUpdate: true });
    },
    onDiscard: () => {
      const id = activeProject?.id;
      if (!id || saveInFlightRef.current.has(id)) return;
      if (conflictRef.current !== id) {
        discardLocalChanges();
        broadcastReset('reset');
        return;
      }
      /** После конфликта сброс разрешён только на фактически перечитанный серверный снимок. */
      const draftAtDiscard = draftEditRef.current;
      void queryClient.fetchQuery<BotProject>({ queryKey: [`/api/projects/${id}`], staleTime: 0 })
        .then(() => {
          if (activeSaveProjectRef.current !== id || draftAtDiscard !== draftEditRef.current) return;
          discardLocalChanges();
          handleViewChangeRaw('canvas');
        })
        .catch(() => toast({ title: 'Не удалось загрузить сохранённую версию', variant: 'destructive' }));
    },
    isSaving: updateProjectMutation.isPending,
    isDirty,
    jsonError,
    onApplyJson: handleApplyJsonInPlace,
    onResetJson: handleResetJson,
    mode: canvasView,
  });

  const { autosave, setAutosave } = useEditorAutosave({
    projectId: activeProject?.id,
    enabled: currentTab === 'editor' && lastLoadedProjectId === activeProject?.id && saveConflict?.projectId !== activeProject?.id,
    draftRevision,
    hasLocalChanges,
    isSaving: updateProjectMutation.isPending,
    mode: canvasView,
    latestActionId: actionHistory[0]?.id ?? null,
    onSave: () => saveProject({ autosaveAttempt: true }),
  });

  // Обработчики узлов через хук
  const {
    handleNodeUpdateWithSheets,
    handleNodeDataReplace,
    handleNodeTypeChange,
    handleNodeIdChange,
    handleNodeMove,
    handleNodeMoveStart,
    handleNodeMoveCancel,
    handleNodeMoveEnd
  } = useNodeHandlers({
    nodes,
    updateNode,
    updateNodeData,
    onActionLog: handleActionLog,
    saveToHistory,
    cancelHistorySnapshot,
    botDataWithSheets,
    setBotDataWithSheets,
    selectedNodeId,
    setSelectedNodeId
  });

  // Синхронизация nodes → botDataWithSheets для undo/redo
  useEffect(() => {
    if (!botDataWithSheets || !botDataWithSheets.activeSheetId) return;
    const activeSheet = botDataWithSheets.sheets.find(sheet => sheet.id === botDataWithSheets.activeSheetId);
    if (!activeSheet || activeSheet.nodes === nodes) return;

    // Обновляем узлы в активном листе при изменении nodes
    const updatedSheets = botDataWithSheets.sheets.map(sheet => {
      if (sheet.id === botDataWithSheets.activeSheetId) {
        return {
          ...sheet,
          nodes
        };
      }
      return sheet;
    });

    setBotDataWithSheets({
      ...botDataWithSheets,
      sheets: updatedSheets
    });
  }, [nodes, botDataWithSheets, setBotDataWithSheets]);

  // Обновляем данные бота при смене проекта
  useEffect(() => {
    if (activeProject?.data && !isLoadingTemplate && !hasLocalChanges &&
      (lastLoadedProjectId !== activeProject?.id)) {

      const projectData = activeProject.data as any;

      // Проверяем формат и мигрируем если нужно
      let sheetsData: BotDataWithSheets;
      if (SheetsManager.isNewFormat(projectData)) {
        sheetsData = projectData;
      } else {
        sheetsData = SheetsManager.migrateLegacyData(projectData as BotData);
      }

      // Миграция keyboardLayout для всех узлов
      sheetsData = {
        ...sheetsData,
        sheets: migrateAllKeyboardLayouts(sheetsData.sheets)
      };

      const sheetFromUrl = getSheetIdFromUrl();
      const nodeFromUrl = getNodeIdFromUrl();
      let targetSheetId = sheetFromUrl;

      if (nodeFromUrl) {
        const sheetForNode = findSheetIdByNodeId(sheetsData.sheets, nodeFromUrl);
        if (sheetForNode) targetSheetId = sheetForNode;
      }

      if (targetSheetId && sheetsData.sheets.some(s => s.id === targetSheetId)) {
        sheetsData = SheetsManager.setActiveSheet(sheetsData, targetSheetId);
      }

      // Устанавливаем данные листов для отображения панели
      setBotDataWithSheets(sheetsData);

      // Устанавливаем активный лист в редактор
      const activeSheet = SheetsManager.getActiveSheet(sheetsData);
      if (activeSheet) {
        setBotData(sheetForEditor(sheetsData.sheets, activeSheet), undefined, undefined, true);
      }

      /** Берём исходную ревизию именно из загруженного снимка. */
      draftBaseRef.current = { id: activeProject.id, revision: activeProject.revision };
      conflictRef.current = undefined;
      setSaveConflict(null);
      setLastLoadedProjectId(activeProject.id);
      localStorage.setItem('lastProjectId', activeProject.id.toString());
    }
  }, [activeProject?.id, isLoadingTemplate, hasLocalChanges, lastLoadedProjectId]);



  /**
   * Обработчик восстановления видимости canvas
   */
  const handleRestoreCanvas = useCallback(() => {
    setFlexibleLayoutConfig(prev => ({
      ...prev,
      elements: prev.elements.map(el => {
        // Восстанавливаем все основные элементы интерфейса
        if (el.type === 'canvas') return el.visible ? el : { ...el, visible: true };
        if (el.id === 'sidebar') return el.visible ? el : { ...el, visible: true };
        if (el.id === 'properties') {
          const nextVisible = !!selectedNodeId;
          return el.visible === nextVisible ? el : { ...el, visible: nextVisible };
        }
        return el;
      })
    }));
  }, [setFlexibleLayoutConfig, selectedNodeId]);

  // Навигация по вкладкам через хук
  const { handleTabChange } = useTabNavigation({
    currentTab,
    setCurrentTab,
    setPreviousTab,
    onOpenCodePanel: handleOpenCodePanel,
    onCloseCodePanel: handleCloseCodePanel,
    onRestoreCanvas: handleRestoreCanvas,
    setLocation,
    projectId: activeProject?.id || null
  });

  // Обработчик кастомного события navigate-tab (из панели свойств)
  useEffect(() => {
    const handler = (e: Event) => {
      const tab = (e as CustomEvent).detail;
      if (tab) handleTabChange(tab);
    };
    window.addEventListener('navigate-tab', handler);
    return () => window.removeEventListener('navigate-tab', handler);
  }, [handleTabChange]);

  // Хук для управления операциями с листами
  const {
    handleSheetAdd,
    handleSheetDelete,
    handleSheetRename,
    handleSheetDuplicate,
    handleSheetSelect,
  } = useSheetHandlers({
    botDataWithSheets,
    setBotDataWithSheets,
    setBotData,
    getBotData,
    handleActionLog,
    saveToHistory,
    toast,
    currentNodeSizes,
    nodes,
    onAfterSelect: () => {
      try {
        if (localStorage.getItem('canvas-auto-fit-sheet') === 'false') return;
      } catch {}
      setFitTrigger(t => t + 1);
    },
  });

  const { handleNodeSelect, handleNodeFocusWithUrl, nodeUrlSyncParams } = useEditorNodeUrl({
    projectId,
    lastLoadedProjectId,
    botDataWithSheets,
    nodes,
    selectedNodeId,
    setSelectedNodeId,
    handleNodeFocus,
    setHighlightNodeId,
    handleSheetSelect,
  });

  // Программная навигация к ноде через портал (двойной клик)
  const { navigateToPortalNode } = usePortalNavigation({
    botDataWithSheets,
    nodes,
    handleSheetSelect,
    handleNodeFocus,
    setSelectedNodeId,
  });

  // Синхронизация ?node= и ?button= с выбранным узлом (после применения deep-link из URL)
  useEffect(() => {
    if (!nodeUrlSyncParams) return;
    syncEditorUrlParams({
      node: nodeUrlSyncParams.node,
      button: nodeUrlSyncParams.button,
    });
  }, [nodeUrlSyncParams]);

  // Проверяем, есть ли выбранный сценарий при загрузке страницы
  useEffect(() => {
    /**
     * Асинхронная функция применения сценария из localStorage к текущему проекту.
     * Используется IIFE-паттерн, так как useEffect не поддерживает async напрямую.
     */
    const apply = async () => {
      const selectedTemplateData = localStorage.getItem('selectedTemplate');
      if (selectedTemplateData && activeProject) {
        try {
          setIsLoadingTemplate(true); // Устанавливаем флаг загрузки сценария
          const template = JSON.parse(selectedTemplateData);
          console.log('Применяем сохраненный сценарий:', template.name);

          // Проверяем, есть ли в сценарии многолистовая структура
          if (template.data.sheets && Array.isArray(template.data.sheets)) {
            console.log('Применяем многолистовой сценарий с листами:', template.data.sheets.length);

            // Создаем новые ID для листов сценария
            const updatedSheets = template.data.sheets.map((sheet: any) => {
              // Очищаем узлы от потенциальных циклических ссылок
              const cleanNodes = sheet.nodes?.map((node: any) => {
                const cleanNode = {
                  id: node.id,
                  type: node.type,
                  position: node.position || { x: 0, y: 0 },
                  data: {
                    ...node.data,
                    // Убираем любые потенциальные циклические ссылки
                    parent: undefined,
                    children: undefined
                  }
                };
                return cleanNode;
              }) || [];

              return {
                id: nanoid(), // Новый уникальный ID для листа
                name: sheet.name,
                nodes: cleanNodes,
                viewState: sheet.viewState || { position: { x: 0, y: 0 }, zoom: 1 },
                createdAt: new Date(),
                updatedAt: new Date()
              };
            });

            const templateDataWithSheets = {
              sheets: updatedSheets,
              activeSheetId: updatedSheets[0]?.id,
              version: 2
            };

            // Устанавливаем многолистовые данные
            setBotDataWithSheets(templateDataWithSheets);

            // Устанавливаем первый лист как активный на холсте
            const firstSheet = updatedSheets[0];
            if (firstSheet) {
              // Пропускаем автоиерархию при загрузке сценариев — расположение сохраняется как есть
              const shouldSkipLayout = true; // Автоиерархия отключена: применяется только вручную через тулбар
              setBotData(sheetForEditor(updatedSheets, firstSheet), template.name, currentNodeSizes, shouldSkipLayout);
            }

            // Вписываем содержимое в экран после применения шаблона
            setFitTrigger(t => t + 1);

            // Сохраняем в проект только если activeProject загружен
            if (activeProject?.id) {
              // Обновляем botDataWithSheets напрямую, а затем вызываем сохранение
              setBotDataWithSheets({
                ...botDataWithSheets,
                ...templateDataWithSheets
              });

              if (template.name) {
                // Оптимистично обновляем имя в кеше списка проектов
                const currentList = queryClient.getQueryData<Array<{ id: number; name: string }>>(['/api/projects/list']);
                if (currentList) {
                  queryClient.setQueryData(
                    ['/api/projects/list'],
                    currentList.map(p => p.id === activeProject.id ? { ...p, name: template.name } : p)
                  );
                }
                // Оптимистично обновляем имя в полном кеше проектов (используется сайдбаром)
                const currentProjects = queryClient.getQueryData<Array<{ id: number; name: string }>>(['/api/projects']);
                if (currentProjects) {
                  queryClient.setQueryData(
                    ['/api/projects'],
                    currentProjects.map(p => p.id === activeProject.id ? { ...p, name: template.name } : p)
                  );
                }
              }

              // Сохраняем данные холста и новое имя одним запросом
              saveProject({ newName: template.name, data: { ...botDataWithSheets, ...templateDataWithSheets } });
            }
          } else {
            // Обычный сценарий без листов - мигрируем к формату с листами
            console.log('Применяем обычный сценарий и мигрируем к формату с листами');
            const migratedData = SheetsManager.migrateLegacyData(template.data);
            setBotDataWithSheets(migratedData);
            // Пропускаем автоиерархию при загрузке сценариев — расположение сохраняется как есть
            const shouldSkipLayout = true; // Автоиерархия отключена: применяется только вручную через тулбар
            setBotData(template.data, template.name, currentNodeSizes, shouldSkipLayout); // автоиерархия отключена при загрузке сценариев

            // Вписываем содержимое в экран после применения шаблона
            setFitTrigger(t => t + 1);

            // Сохраняем в проект только если activeProject загружен
            if (activeProject?.id) {
              // Обновляем botDataWithSheets напрямую, а затем вызываем сохранение
              setBotDataWithSheets({
                ...botDataWithSheets,
                ...migratedData
              });

              if (template.name) {
                // Оптимистично обновляем имя в кеше списка проектов
                const currentList = queryClient.getQueryData<Array<{ id: number; name: string }>>(['/api/projects/list']);
                if (currentList) {
                  queryClient.setQueryData(
                    ['/api/projects/list'],
                    currentList.map(p => p.id === activeProject.id ? { ...p, name: template.name } : p)
                  );
                }
                // Оптимистично обновляем имя в полном кеше проектов (используется сайдбаром)
                const currentProjects = queryClient.getQueryData<Array<{ id: number; name: string }>>(['/api/projects']);
                if (currentProjects) {
                  queryClient.setQueryData(
                    ['/api/projects'],
                    currentProjects.map(p => p.id === activeProject.id ? { ...p, name: template.name } : p)
                  );
                }
              }

              // Сохраняем данные холста и новое имя одним запросом
              saveProject({ newName: template.name, data: migratedData });
            }
          }

          // Принудительно инвалидируем кеш проектов после применения сценария
          // чтобы на странице "Проекты" отображалось правильное количество листов
          queryClient.invalidateQueries({ queryKey: ['/api/projects'] });

          toast({
            title: 'Сценарий применен',
            description: `Сценарий "${template.name}" успешно загружен`,
          });

          // Удаляем сохраненный сценарий
          localStorage.removeItem('selectedTemplate');

          // Небольшая задержка, чтобы дать время на сохранение, затем убираем флаг
          setTimeout(() => {
            setIsLoadingTemplate(false);
          }, 1000);
        } catch (error) {
          console.error('Ошибка применения сохраненного сценария:', error);
          localStorage.removeItem('selectedTemplate');
          setIsLoadingTemplate(false); // Убираем флаг при ошибке
        }
      }
    };
    apply();
  }, [activeProject?.id, setBotData, setBotDataWithSheets, saveProject, toast, queryClient]);

  /** Одна команда группы сохраняет общий снимок и очищает привязки удалённых клавиатур. */
  const { deleteNode: handleNodeDelete, deleteNodes: handleNodesDelete } = useEditorNodeDeletion({
    saveToHistory, updateNodes, log: handleActionLog, selectedId: selectedNodeId, select: setSelectedNodeId,
  });
  /** Создание HTTP-веток использует общий граф, историю и навигацию всех вариантов панели. */
  const handleHttpStatusBranch = useEditorHttpStatusBranch({
    nodes, project: botDataWithSheets, sizes: currentNodeSizes, scope: `${activeProject?.id}:${botDataWithSheets?.activeSheetId}`,
    saveToHistory, updateNodes, log: handleActionLog, focus: handleNodeFocusWithUrl, navigate: navigateToPortalNode,
  });

  /**
   * Удаляет соединение между узлами с сохранением в историю.
   */
  const handleConnectionDelete = useCallback((fromId: string, toId: string, type: string, buttonId?: string) => {
    saveToHistory();
    const sourceForDelete = nodes.find((n) => n.id === fromId);
    let clearInvoicePayHostId: string | null = null;
    if (type === 'button-goto' && sourceForDelete?.type === 'keyboard') {
      const payBtn = findPayButtonOnKeyboard(sourceForDelete);
      const host = findInvoiceHostForKeyboard(fromId, nodes);
      if (payBtn && host && (host.data as any)?.autoTransitionTo === toId) {
        clearInvoicePayHostId = host.id;
      }
    }

    const updatedNodes = nodes.map(n => {
      const data = { ...n.data };

      if (clearInvoicePayHostId && n.id === clearInvoicePayHostId) {
        data.enableAutoTransition = false;
        delete data.autoTransitionTo;
        return { ...n, data };
      }

      if (n.id === fromId) {
        if (type === 'trigger-next') {
          delete data.autoTransitionTo;
        } else if (type === 'auto-transition') {
          data.enableAutoTransition = false;
          delete data.autoTransitionTo;
        } else if (type === 'button-goto') {
          /** У цикла два независимых выхода, в том числе к одной цели. */
          if (n.type === 'loop') return setLoopTarget(n, buttonId, '');
          /** При общей цели удаляется только выбранный выход ошибки HTTP. */
          if (n.type === 'http_request' && n.data.httpRequestErrorTarget === toId) return disconnectHttpErrorPort(n, toId);
          if (clearInvoicePayHostId) {
            return n;
          }
          const buttons = (data.buttons as any[] | undefined) ?? [];
          data.buttons = buttons.map((btn: any) =>
            btn.action === 'goto' && btn.target === toId ? { ...btn, target: undefined } : btn
          );
          // condition-узел хранит переходы в branches, а не в buttons
          const branches = (data.branches as any[] | undefined) ?? [];
          if (branches.length > 0) {
            data.branches = branches.map((b: any) =>
              b.target === toId ? { ...b, target: undefined } : b
            );
          }
        } else if (type === 'input-target') {
          delete data.inputTargetNodeId;
          // Также чистим autoTransitionTo для input-узлов (fallback для старых данных)
          if (n.type === 'input') {
            delete data.autoTransitionTo;
          }
        } else if (type === 'keyboard-link') {
          return { ...n, data: clearKeyboardNodeId(data) };
        }
        return { ...n, data };
      }

      // condition-source хранится в condition-узле (toId) как sourceNodeId
      if (n.id === toId && type === 'condition-source') {
        delete (data as typeof data & { sourceNodeId?: string }).sourceNodeId;
        return { ...n, data };
      }

      if (n.id === toId && type === 'forward-source' && n.type === 'forward_message') {
        delete (data as typeof data & {
          sourceMessageId?: string;
          sourceMessageVariableName?: string;
          sourceMessageNodeId?: string;
        }).sourceMessageId;
        delete (data as typeof data & {
          sourceMessageId?: string;
          sourceMessageVariableName?: string;
          sourceMessageNodeId?: string;
        }).sourceMessageVariableName;
        delete (data as typeof data & {
          sourceMessageId?: string;
          sourceMessageVariableName?: string;
          sourceMessageNodeId?: string;
        }).sourceMessageNodeId;
        (data as typeof data & { sourceMessageIdSource?: string }).sourceMessageIdSource = 'current_message';
        return { ...n, data };
      }

      return n;
    });
    updateNodes(updatedNodes);
    handleActionLog('disconnect', 'Удалено соединение');
  }, [nodes, updateNodes, saveToHistory, handleActionLog]);

  /**
   * Обёртка над duplicateNode с логированием в историю.
   * Принимает опциональную целевую позицию и передаёт её в duplicateNode,
   * чтобы дубль появлялся именно там, где пользователь кликнул правой кнопкой
   * или где находится курсор при нажатии Ctrl+D.
   *
   * @param nodeId - ID узла для дублирования
   * @param targetPosition - Целевая позиция в координатах канваса (опционально)
   */
  const handleNodeDuplicate = useCallback((nodeId: string, targetPosition?: { x: number; y: number }) => {
    const node = nodes.find(n => n.id === nodeId);
    handleActionLog('duplicate', `Дублирован узел "${node?.type || 'Unknown'}"`);
    // Сохраняем в историю ДО изменений
    saveToHistory();
    _duplicateNode(nodeId, targetPosition);
  }, [_duplicateNode, nodes, handleActionLog, saveToHistory]);

  /**
   * Выполняет автоматическую иерархическую расстановку всех узлов на холсте.
   * Сохраняет текущее состояние в историю перед применением раскладки.
   */
  const handleAutoLayout = useCallback(() => {
    const currentData = getBotData();
    const newNodes = applyTemplateLayout(currentData.nodes, [], undefined, currentNodeSizes);
    saveToHistory();
    handleActionLog('update', 'Авто-расстановка узлов');
    updateNodes(newNodes);
  }, [getBotData, currentNodeSizes, saveToHistory, handleActionLog, updateNodes]);

  // Обработчики кнопок через хук
  const { handleButtonAdd, handleButtonUpdate, handleButtonDelete } = useButtonHandlers({
    nodes,
    addButton,
    updateButton,
    deleteButton,
    onActionLog: handleActionLog,
    saveToHistory
  });

  const handleComponentDrag = useCallback((_component: ComponentDefinition) => {
    // Handle component drag start if needed
  }, []);

  /** Только последнюю добавленную через плюс операцию при необходимости показываем в кадре. */
  const [addedCollectionNodeId, setAddedCollectionNodeId] = useState<string>();
  const clearAddedCollectionNode = useCallback(() => setAddedCollectionNodeId(undefined), []);

  const handleComponentAdd = useCallback((component: ComponentDefinition, dropPosition?: Node['position']) => {
    // Prevent adding nodes during template loading
    if (isLoadingTemplate) {
      return;
    }

    // Создаем новый узел из компонента
    const clonedData = structuredClone(component.defaultData || {});
    // Регенерируем id кнопок чтобы они были уникальны между узлами
    if (Array.isArray((clonedData as any).buttons)) {
      (clonedData as any).buttons = (clonedData as any).buttons.map((btn: any) => ({ ...btn, id: generateButtonId() }));
    }

    const collectionView = !dropPosition && component.type === 'http_request' && clonedData.httpCollectionOperation
      ? collectionPlacementViewport() : undefined;
    const position = dropPosition ?? (collectionView ? { x: 0, y: 0 } : { x: 200 + Math.random() * 100, y: 200 + Math.random() * 100 });

    /** Счёт — сразу с соседней клавиатурой «Оплатить» */
    if ((component.type as string) === 'send_invoice') {
      const { invoice, keyboard } = buildInvoiceWithPayKeyboard(
        nanoid(),
        nanoid(),
        position,
        clonedData as Record<string, unknown>,
      );
      console.log('📝 Добавление узла: send_invoice + keyboard');
      handleActionLog('add', 'Добавлен счёт со клавиатурой «Оплатить»');
      saveToHistory();
      addNode(invoice);
      addNode(keyboard);
      return;
    }

    const newNode: Node = {
      id: nanoid(),
      type: component.type,
      position,
      data: clonedData
    };

    // Логируем добавление в историю действий
    console.log('📝 Добавление узла:', component.type);
    handleActionLog('add', `Добавлен узел "${component.type}"`);

    // Сохраняем в историю ДО изменений
    saveToHistory();

    // Добавляем узел на холст
    if (collectionView) {
      addNode(newNode, existing => placeCollectionNode(existing, currentNodeSizes, collectionView));
      setAddedCollectionNodeId(newNode.id);
    } else {
      addNode(newNode);
    }

  }, [addNode, currentNodeSizes, isLoadingTemplate, handleActionLog, saveToHistory]);

  /**
   * Обработчик явного сохранения проекта
   *
   * Вызывается при нажатии кнопки "Применить" в панели свойств
   */
  const handleSaveProject = useCallback(() => {
    if (activeProject?.id) {
      saveProject({ restartOnUpdate: true });
    }
  }, [activeProject?.id, saveProject]);

  /**
   * Обработчик открытия модального окна сохранения сценария
   */
  const handleSaveAsTemplate = useCallback(() => {
    setShowSaveTemplate(true);
  }, []);

  const {
    handleLoadTemplate,
    handleGoToProjects,
    handleProjectSelect,
  } = useProjectNavigation();





  // Определяем содержимое панели свойств для переиспользования
  // В режиме JSON скрываем панель свойств
  const propertiesContent = activeProject && currentTab === 'editor' && canvasView !== 'json' ? (
    <PropertiesPanel
      projectId={activeProject.id}
      selectedNode={selectedNode}
      allNodes={nodes}
      allSheets={botDataWithSheets?.sheets || []}
      currentSheetId={botDataWithSheets?.activeSheetId || undefined}
      onNodeUpdate={handleNodeUpdateWithSheets}
      onHttpStatusBranch={handleHttpStatusBranch}
      onNodeDataReplace={handleNodeDataReplace}
      onNodeTypeChange={handleNodeTypeChange}
      onNodeIdChange={handleNodeIdChange}
      onButtonAdd={handleButtonAdd}
      onButtonUpdate={handleButtonUpdate}
      onButtonDelete={handleButtonDelete}
      onNodeAdd={addNode}
      onNodeDelete={handleNodeDelete}
      onClose={() => { handleToggleProperties(); setShowMobileProperties(false); }}
      onActionLog={handleActionLog}
      onSaveProject={handleSaveProject}
      focusButtonId={focusButtonId}
    />
  ) : null;

  /** Полные активные проекты для переходов между листами берутся из общего с сайдбаром кэша. */
  const { projects: allProjects } = useProjectsQuery(false);

  const { unarchiveProject, isPending: isUnarchivePending } = useArchiveProjectMutation();

  const isCurrentProjectArchived = Boolean(
    (activeProject as BotProjectWithArchive | undefined)?.isArchivedForMe,
  );

  const handleUnarchiveCurrentProject = useCallback(() => {
    if (activeProject?.id) {
      unarchiveProject(activeProject.id);
    }
  }, [activeProject?.id, unarchiveProject]);

  // Определяем содержимое панели кода
  const codeContent = activeProject && codeWorkspace.enabled ? (
    <Suspense fallback={<LazyPanelFallback />}>
      <CodePanel
        botDataArray={[activeProject.data as BotData]}
        projectIds={[activeProject.id]}
        projectName={activeProject.name}
        projects={allProjects}
        onProjectChange={(id) => { setSelectedDatabaseTokenId(null); setLocation(`/projects/${id}?tab=export`); }}
        onRefresh={() => { void loadContent(selectedFormat, true); }}
        onClose={handleCloseCodePanel}
        selectedFormat={selectedFormat}
        onFormatChange={handleFormatChange}
        areAllCollapsed={areAllCollapsed}
        onCollapseChange={setAreAllCollapsed}
        showFullCode={showFullCode}
        onShowFullCodeChange={setShowFullCode}
        codeContent={generatedCodeContent}
        isLoading={isCodeLoading}
        displayContent={displayContent}
        onApplyJson={(jsonString) => handleApplyJsonToBotData(jsonString)}
        editedContent={editedJsonContent}
        onResetEditor={() => {
          isResettingEditorRef.current = true;
          setEditedJsonContent('');
          editorRef.current?.setValue(displayContent);
          setTimeout(() => { isResettingEditorRef.current = false; }, 0);
        }}
      />
    </Suspense>
  ) : null;

  /** Временный сбой сервера или сессии не означает, что проект удалён. */
  if (projectLoadError && !activeProject) return <ProjectLoadFailure />;
  // Показываем компонент 404 если проект не найден
  if (projectNotFound) {
    return <ProjectNotFound />;
  }

  if (!activeProject) {
    return (
      <div className="app-viewport flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
            <i className="fas fa-spinner fa-spin text-gray-400 text-xl"></i>
          </div>
          <p className="text-gray-600">Загрузка проекта...</p>
        </div>
      </div>
    );
  }

  // Функция рендеринга содержимого для гибкого макета
  /** Общая палитра для мобильного холста и боковой панели на планшете. */
  const mobileSidebar = (
    <ComponentsSidebar
      onComponentDrag={handleComponentDrag}
      onComponentAdd={handleComponentAdd}
      onLayoutChange={updateLayoutConfig}
      onGoToProjects={handleGoToProjects}
      onProjectSelect={handleProjectSelect}
      currentProjectId={activeProject?.id}
      activeSheetId={botDataWithSheets?.activeSheetId}
      onToggleCanvas={handleToggleCanvas}
      onToggleHeader={handleToggleHeader}
      onToggleProperties={handleToggleProperties}
      onShowFullLayout={() => {
        setFlexibleLayoutConfig(prev => ({
          ...prev,
          elements: prev.elements.map(element => ({ ...element, visible: true }))
        }))
      }}
      canvasVisible={flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible ?? true}
      headerVisible={flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible ?? true}
      propertiesVisible={flexibleLayoutConfig.elements.find(el => el.id === 'properties')?.visible ?? true}
      showLayoutButtons={!flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible && !flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible}
      onSheetAdd={handleSheetAdd}
      onSheetDelete={handleSheetDelete}
      onSheetRename={handleSheetRename}
      onSheetDuplicate={handleSheetDuplicate}
      onSheetSelect={handleSheetSelect}
      isMobile={isMobile}
      mobilePaletteOpen={isMobile ? mobilePaletteOpen : undefined}
      onMobilePaletteChange={setMobilePaletteOpen}
      onClose={() => isMobile ? setMobilePaletteOpen(false) : setShowMobileSidebar(false)}
      onNodeFocus={(nodeId, buttonId) => {
        handleNodeFocusWithUrl(nodeId, buttonId);
        if (isMobile) setMobilePaletteOpen(false);
        else setShowMobileSidebar(false);
        setShowMobileProperties(true);
      }}
    />
  );

  const renderFlexibleLayoutContent = () => {
    /** В этом макете основные переходы и действия уже выведены в AppSidebar. */
    const headerContent = (
      <AdaptiveHeader
        hasWorkspaceSidebar
        config={layoutConfig}
        projectName={activeProject.name}
        projects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
        currentProjectId={activeProject.id}
        onProjectChange={handleProjectSelect}
        currentTab={currentTab}
        onTabChange={handleTabChange}
        onExport={() => { }}
        onSaveAsTemplate={handleSaveAsTemplate}
        onLoadTemplate={handleLoadTemplate}
        onLayoutSettings={() => setShowLayoutManager(true)}
        onToggleHeader={handleToggleHeader}
        onToggleSidebar={handleToggleSidebar}
        onToggleProperties={handleToggleProperties}
        onToggleCanvas={handleToggleCanvas}
        onToggleCode={handleToggleCodePanel}
        onToggleCodeEditor={handleToggleCodeEditor}
        headerVisible={flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible ?? true}
        sidebarVisible={flexibleLayoutConfig.elements.find(el => el.id === 'sidebar')?.visible ?? true}
        propertiesVisible={flexibleLayoutConfig.elements.find(el => el.id === 'properties')?.visible ?? true}
        canvasVisible={flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible ?? true}
        codeVisible={codePanelVisible}
        codeEditorVisible={codeEditorVisible}
        onOpenMobileSidebar={() => isMobile ? setMobilePaletteOpen(true) : setShowMobileSidebar(true)}
        onOpenMobileProperties={() => setShowMobileProperties(true)}
        isCurrentProjectArchived={isCurrentProjectArchived}
        onUnarchiveCurrentProject={handleUnarchiveCurrentProject}
        isUnarchivePending={isUnarchivePending}
        adminModeContent={isAdminEditor ? <AdminProjectBanner embedded projectId={projectId} onBack={() => setLocation('/admin/users')} /> : undefined}
      />
    );

    const canvasContent = codeWorkspace.enabled && codeEditorVisible ? (
      // Показываем редактор кода поверх canvas
      <div className="h-full flex flex-col">
        {selectedFormat === 'readme' ? (
          <Suspense fallback={<LazyPanelFallback />}>
            <ReadmePreview
              markdownContent={displayContent}
              theme={theme}
              onContentChange={(content) => {
                // Обновляем контент README в состоянии генератора
                setCodeContent(prev => ({ ...prev, readme: content }));
              }}
            />
          </Suspense>
        ) : (
          <Suspense fallback={<LazyPanelFallback />}>
            <CodeEditorArea
              isMobile={false}
              isLoading={isCodeLoading}
              displayContent={displayContent}
              selectedFormat={selectedFormat}
              theme={theme}
              editorRef={editorRef}
              codeStats={codeStats}
              setAreAllCollapsed={setAreAllCollapsed}
              areAllCollapsed={areAllCollapsed}
              onContentChange={(value) => { if (!isResettingEditorRef.current) setEditedJsonContent(value); }}
            />
          </Suspense>
        )}
      </div>
    ) : (
      <div className="h-full flex flex-col">
        {/* Универсальная панель изменений сверху */}
        {currentTab === 'editor' && (
          <StagingBar
            {...stagingBar}
            actionHistory={actionHistory}
            onDismissRemoteSync={dismissRemoteCanvasSync}
            autosave={autosave}
          />
        )}
        {currentTab === 'editor' && saveConflict && saveConflict.projectId === activeProject?.id && (
          <ProjectSaveConflictAlert source={saveConflict.source} onOpenVersions={() => handleTabChange('versions')}
            onCopyDraft={botDataWithSheets ? () => {
              void navigator.clipboard.writeText(JSON.stringify(botDataWithSheets, null, 2))
                .then(() => toast({ title: 'Черновик скопирован' }))
                .catch(() => toast({ title: 'Не удалось скопировать черновик', variant: 'destructive' }));
            } : undefined}
            onLoadSaved={() => {
              if (window.confirm('Загрузить сохранённую версию и сбросить локальный черновик?')) stagingBar.onDiscard();
            }}
          />
        )}
        {/* Контейнер вкладок: relative нужен для absolute-позиционирования JSON-редактора поверх Canvas */}
        <div className="flex-1 min-h-0 relative">

          {/* JSON-редактор — абсолютно поверх Canvas, виден только в json-режиме вкладки editor */}
          {currentTab === 'editor' && canvasView === 'json' && (
            <div className="@container absolute inset-0 z-10 flex flex-col">
              {/* Подписи действий зависят от ширины панели JSON. */}
              <div className="flex shrink-0 items-center justify-end gap-2 px-4 py-2 bg-gradient-to-r from-white via-slate-50 to-white dark:from-slate-950/95 dark:via-slate-900/95 dark:to-slate-950/95 border-b border-slate-200/50 dark:border-slate-600/50">
                {([
                  ['copy', 'Копировать', 'Копировать весь JSON', Copy],
                  ['cut', 'Вырезать всё', 'Вырезать весь JSON', Scissors],
                  ['paste', 'Вставить', 'Заменить текст из буфера обмена', ClipboardPaste],
                ] as const).map(([action, label, title, Icon]) => (
                  <button key={action} type="button" onClick={() => void handleCanvasJsonClipboard(action)}
                    disabled={action !== 'paste' && !jsonContent} aria-label={label} title={title}
                    className="flex h-6 shrink-0 items-center gap-1 rounded-sm border bg-background px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50">
                    <Icon className="size-3" aria-hidden="true" />
                    <span className="hidden @[480px]:inline">{label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAreAllCollapsed(!areAllCollapsed)}
                  className="flex items-center gap-1 h-6 px-2 text-xs rounded-sm border bg-background hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                  title={areAllCollapsed ? 'Развернуть всё' : 'Свернуть всё'}
                >
                  {areAllCollapsed ? (
                    <>
                      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 4l4 4 4-4M4 8l4 4 4-4"/></svg>
                      Развернуть
                    </>
                  ) : (
                    <>
                      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 6l4-4 4 4M4 10l4 4 4-4"/></svg>
                      Свернуть
                    </>
                  )}
                </button>
                <div className="h-4 w-px bg-slate-300/50 dark:bg-slate-600/50" />
                <CanvasViewToggle value={canvasView} onChange={handleViewChange} />
              </div>
              <div className="flex-1 min-h-0">
                <Suspense fallback={<LazyPanelFallback />}>
                  <CodeEditorArea
                    isMobile={false}
                    isLoading={false}
                    displayContent={jsonContent}
                    selectedFormat="json"
                    theme={theme}
                    editorRef={editorRef}
                    codeStats={codeStats}
                    setAreAllCollapsed={setAreAllCollapsed}
                    areAllCollapsed={areAllCollapsed}
                    onContentChange={handleJsonChange}
                    className="border-0 rounded-none shadow-none"
                  />
                </Suspense>
              </div>
            </div>
          )}

          {/* Canvas — всегда в DOM пока активна вкладка editor, скрыт в json-режиме.
              Это сохраняет zoom/pan состояние при переключении между canvas и json видами. */}
          {currentTab === 'editor' && (
            <div className={`h-full${canvasView === 'json' ? ' invisible pointer-events-none' : ''}`}>
              <Canvas
                botData={botDataWithSheets || undefined}
                onBotDataUpdate={handleBotDataUpdate}
                nodes={nodes}
                selectedNodeId={selectedNodeId}
                onNodeSelect={handleNodeSelect}
                onHttpStatusBranch={handleHttpStatusBranch}
                onNodeAdd={addNode}
                onNodeDelete={handleNodeDelete}
                onNodesDelete={handleNodesDelete}
                onNodeDuplicate={handleNodeDuplicate}
                onNodeMove={handleNodeMove}
                onNodeMoveStart={handleNodeMoveStart}
                onNodeMoveEnd={handleNodeMoveEnd}
                onNodeMoveCancel={handleNodeMoveCancel}
                onNodesUpdate={updateNodes}
                onUndo={undo}
                onUndoSteps={undoSteps}
                onRedo={redo}
                canUndo={canUndo}
                canRedo={canRedo}
                onSave={() => saveProject({ restartOnUpdate: true })}
                onSaveWithNote={(note) => saveProject({ restartOnUpdate: true, commitMessage: note })}
                isSaving={updateProjectMutation.isPending}
                autosave={autosave}
                onAutosaveChange={setAutosave}
                onCopyToClipboard={copyToClipboard}
                onPasteFromClipboard={pasteFromClipboard}
                hasClipboardData={hasClipboardData()}
                isNodeBeingDragged={isNodeBeingDragged}
                setIsNodeBeingDragged={setIsNodeBeingDragged}
                onToggleHeader={handleToggleHeader}
                onToggleSidebar={handleToggleSidebar}
                onToggleProperties={handleToggleProperties}
                onToggleCanvas={handleToggleCanvas}
                headerVisible={flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible ?? true}
                sidebarVisible={flexibleLayoutConfig.elements.find(el => el.id === 'sidebar')?.visible ?? true}
                propertiesVisible={flexibleLayoutConfig.elements.find(el => el.id === 'properties')?.visible ?? true}
                canvasVisible={flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible ?? true}
                mobilePalette={isMobile ? mobileSidebar : undefined}
                  onOpenMobileSidebar={isMobile ? undefined : handleOpenMobileSidebar}
                onOpenMobileProperties={handleOpenMobileProperties}
                onNodeSizesChange={handleNodeSizesChange}
                onActionLog={handleActionLog}
                actionHistory={actionHistory}
                onActionHistoryRemove={(ids) => setActionHistory((prev: ActionHistoryItem[]) => prev.filter(a => !ids.has(a.id)))}
                onConnectionDelete={handleConnectionDelete}
                onConnectionCreate={saveToHistory}
                autoFitOnLoad
                suppressAutoFit={canvasView === 'json' || suppressRemoteAutoFit}
                fitTrigger={fitTrigger}
                focusNodeId={focusNodeId}
                addedCollectionNodeId={addedCollectionNodeId}
                onCollectionNodeShown={clearAddedCollectionNode}
                highlightNodeId={highlightNodeId}
                onMoveNodeToSheet={moveNodeToSheet}
                onAutoLayout={handleAutoLayout}
                canvasView={canvasView}
                onViewChange={currentTab === 'editor' ? handleViewChange : undefined}
                projectId={activeProject?.id}
                projects={allProjects.map((p) => ({ id: p.id, name: p.name, ownerId: p.ownerId, data: p.data }))}
                onPortalNavigate={navigateToPortalNode}
                onRestoreVersion={discardLocalChanges}
              />
            </div>
          )}

          {/* Остальные вкладки */}
          {currentTab === 'bot' && (
            <div className="h-full">
              <BotLayout
                projectId={activeProject.id}
                projectName={activeProject.name}
                allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                onProjectChange={(projectId) => {
                  setLocation(`/projects/${projectId}`);
                }}
              />
            </div>
          )}
          {currentTab === 'terminal' && (
            <div className="h-full">
              <Suspense fallback={<LazyPanelFallback />}>
                <TerminalPanel
                  allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                  currentProjectId={activeProject.id}
                  onProjectChange={(projectId) => {
                    setLocation(`/projects/${projectId}`);
                  }}
                />
              </Suspense>
            </div>
          )}
          {currentTab === 'users' && (
            <div className="h-full overflow-hidden">
              <Suspense fallback={<LazyPanelFallback />}>
                <UserDatabasePanel
                  projectId={activeProject.id}
                  projectName={activeProject.name}
                  onOpenDialogPanel={handleOpenDialogPanel}
                  onOpenUserDetailsPanel={handleOpenUserDetailsPanel}
                  onNavigateToDialog={(user) => { if (user.tokenId) setSelectedDatabaseTokenId(user.tokenId); setPendingDialogUser(user); handleTabChange('dialogs'); }}
                  selectedTokenId={selectedDatabaseTokenId}
                  onSelectToken={setSelectedDatabaseTokenId}
                  allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                  onProjectChange={(projectId) => {
                    setSelectedDatabaseTokenId(null);
                    setLocation(`/projects/${projectId}`);                }}
                />
              </Suspense>
            </div>
          )}
          {currentTab === 'dialogs' && (
            <div className="h-full overflow-hidden">
              <UserMessagesLiveProvider projectId={activeProject.id}>
                <Suspense fallback={<LazyPanelFallback />}>
                  <DialogsTabContent
                    projectId={activeProject.id}
                    projectName={activeProject.name}
                    selectedTokenId={selectedDatabaseTokenId}
                    onSelectToken={setSelectedDatabaseTokenId}
                    initialUser={pendingDialogUser}
                    allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                    onProjectChange={(pid) => {
                      setSelectedDatabaseTokenId(null);
                      setLocation(`/projects/${pid}`);
                    }}
                  />
                </Suspense>
              </UserMessagesLiveProvider>
            </div>
          )}
          {currentTab === 'broadcast' && (
            <div className="h-full overflow-hidden">
              <Suspense fallback={<LazyPanelFallback />}>
                <BroadcastPanel
                  projectId={activeProject.id}
                  selectedTokenId={selectedDatabaseTokenId}
                  onSelectToken={setSelectedDatabaseTokenId}
                  allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                  onProjectChange={(projectId) => {
                    setSelectedDatabaseTokenId(null);
                    setLocation(`/projects/${projectId}`);
                  }}
                />
              </Suspense>
            </div>
          )}
          {currentTab === 'analytics' && (
            <div className="h-full overflow-hidden">
              <Suspense fallback={<LazyPanelFallback />}>
                <AnalyticsPanel
                  projectId={activeProject.id}
                  selectedTokenId={selectedDatabaseTokenId}
                  onSelectToken={setSelectedDatabaseTokenId}
                  allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                  onProjectChange={(projectId) => {
                    setSelectedDatabaseTokenId(null);
                    setLocation(`/projects/${projectId}`);
                  }}
                />
              </Suspense>
            </div>
          )}
          {currentTab === 'tables' && (
            <div className="h-full overflow-hidden">
              <Suspense fallback={<LazyPanelFallback />}>
                <TablesPanel
                  sheets={botDataWithSheets?.sheets}
                  projectId={activeProject.id}
                  selectedTokenId={selectedDatabaseTokenId}
                  onSelectToken={setSelectedDatabaseTokenId}
                  allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                  onProjectChange={(projectId) => {
                    setSelectedDatabaseTokenId(null);
                    setLocation(`/projects/${projectId}`);
                  }}
                />
              </Suspense>
            </div>
          )}
          {currentTab === 'files' && (
            <div className="h-full overflow-hidden">
              <Suspense fallback={<LazyPanelFallback />}>
                <FilesTabPage
                  projectId={activeProject.id}
                  selectedTokenId={selectedDatabaseTokenId}
                  onSelectToken={setSelectedDatabaseTokenId}
                  allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                  onProjectChange={(projectId) => {
                    setSelectedDatabaseTokenId(null);
                    setLocation(`/projects/${projectId}`);
                  }}
                  onNodeUpdate={handleNodeUpdateWithSheets}
                  allSheets={botDataWithSheets?.sheets}
                  attachTarget={filesAttachTarget}
                  onSwitchToCanvas={() => setCurrentTab('editor')}
                  onFocusNode={(nodeId) => { setCurrentTab('editor'); navigateToPortalNode(nodeId); }}
                  onSetActiveSheet={(sheetId) => {
                    if (botDataWithSheets) setBotDataWithSheets({ ...botDataWithSheets, activeSheetId: sheetId });
                  }}
                  onSelectNode={(nodeId) => setSelectedNodeId(nodeId)}
                />
              </Suspense>
            </div>
          )}
          {currentTab === 'versions' && (
            <div className="h-full overflow-hidden">
              <Suspense fallback={<LazyPanelFallback />}>
                <VersionsPanel
                  projectId={activeProject.id}
                  projects={allProjects}
                  onProjectChange={(id) => { setSelectedDatabaseTokenId(null); setLocation(`/projects/${id}?tab=versions`); }}
                  onRestored={discardLocalChanges}
                />
              </Suspense>
            </div>
          )}
          {currentTab === 'agent' && (
            <div className="workspace-agent-host h-full bg-background overflow-auto">
              <Suspense fallback={<LazyPanelFallback />}>
                <AgentTokensPanel />
              </Suspense>
            </div>
          )}
          {/* Для вкладки Экспорт показываем пустой контейнер */}
          {currentTab === 'export' && <div className="h-full bg-background" />}
        </div>
      </div>
    );

    const sidebarContent = codeWorkspace.enabled && codePanelVisible ? (
      // Показываем CodePanel поверх sidebar
      <div className="h-full border-r bg-background">
        <Suspense fallback={<LazyPanelFallback />}>
          <CodePanel
            botDataArray={[activeProject.data as BotData]}
            projectIds={[activeProject.id]}
            projectName={activeProject.name}
            projects={allProjects}
            onProjectChange={(id) => { setSelectedDatabaseTokenId(null); setLocation(`/projects/${id}?tab=export`); }}
            onRefresh={() => { void loadContent(selectedFormat, true); }}
            onClose={handleToggleCodePanel}
            selectedFormat={selectedFormat}
            onFormatChange={handleFormatChange}
            areAllCollapsed={areAllCollapsed}
            onCollapseChange={setAreAllCollapsed}
            showFullCode={showFullCode}
            onShowFullCodeChange={setShowFullCode}
            codeContent={generatedCodeContent}
            isLoading={isCodeLoading}
            displayContent={displayContent}
            onApplyJson={(jsonString) => handleApplyJsonToBotData(jsonString)}
            editedContent={editedJsonContent}
            onResetEditor={() => {
              isResettingEditorRef.current = true;
              setEditedJsonContent('');
              editorRef.current?.setValue(displayContent);
              setTimeout(() => { isResettingEditorRef.current = false; }, 0);
            }}
          />
        </Suspense>
      </div>
    ) : currentTab === 'editor' ? (
      <ComponentsSidebar
        onComponentDrag={handleComponentDrag}
        onComponentAdd={handleComponentAdd}
        onLayoutChange={updateLayoutConfig}
        onGoToProjects={handleGoToProjects}
        onProjectSelect={handleProjectSelect}
        currentProjectId={activeProject?.id}
        activeSheetId={botDataWithSheets?.activeSheetId}
        headerContent={headerContent}
        sidebarContent={<div>Sidebar</div>}
        canvasContent={canvasContent}
        propertiesContent={propertiesContent}
        onToggleCanvas={handleToggleCanvas}
        onToggleHeader={handleToggleHeader}
        onToggleProperties={handleToggleProperties}
        onShowFullLayout={() => {
          setFlexibleLayoutConfig(prev => ({
            ...prev,
            elements: prev.elements.map(element => ({ ...element, visible: true }))
          }))
        }}
        canvasVisible={flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible ?? true}
        headerVisible={flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible ?? true}
        propertiesVisible={flexibleLayoutConfig.elements.find(el => el.id === 'properties')?.visible ?? true}
        showLayoutButtons={!flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible && !flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible}
        onSheetAdd={handleSheetAdd}
        onSheetDelete={handleSheetDelete}
        onSheetRename={handleSheetRename}
        onSheetDuplicate={handleSheetDuplicate}
        onSheetSelect={handleSheetSelect}
        isMobile={isMobile}
        onClose={handleToggleSidebar}
        onNodeFocus={handleNodeFocusWithUrl}
      />
    ) : null;

    if (useFlexibleLayout) {
      return (
        <UserMessagesLiveProvider projectId={activeProject.id}>
        <div className="app-viewport flex w-full">
          {/** Левый сайдбар навигации */}
          <AppSidebar
            projectName={activeProject.name}
            botInfo={null}
            currentTab={currentTab}
            onTabChange={handleTabChange}
            onSaveAsTemplate={handleSaveAsTemplate}
            onLoadTemplate={handleLoadTemplate}
            isCollapsed={isCollapsed}
            onToggleCollapsed={toggleCollapsed}
            headerVisible={flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible ?? false}
            onToggleHeader={handleToggleHeader}
          />
          {/** Основная рабочая область */}
          <div className="flex-1 min-w-0 overflow-hidden h-full">
        <SimpleLayoutCustomizer
          config={flexibleLayoutConfig}
          onConfigChange={setFlexibleLayoutConfig}
        >
          <FlexibleLayout
            config={flexibleLayoutConfig}
            headerContent={headerContent}
            sidebarContent={sidebarContent}
            canvasContent={canvasContent}
            propertiesContent={propertiesContent}
            codeContent={codeContent}
            codeEditorContent={
              activeProject && codeWorkspace.enabled ? (
                <div className="h-full flex flex-col">
                  <Suspense fallback={<LazyPanelFallback />}>
                    <CodeEditorArea
                      isMobile={false}
                      isLoading={isCodeLoading}
                      displayContent={displayContent}
                      selectedFormat={selectedFormat}
                      theme={theme}
                      editorRef={editorRef}
                      codeStats={codeStats}
                      setAreAllCollapsed={setAreAllCollapsed}
                      areAllCollapsed={areAllCollapsed}
                      onContentChange={(value) => { if (!isResettingEditorRef.current) setEditedJsonContent(value); }}
                    />
                  </Suspense>
                </div>
              ) : null
            }
            dialogContent={
              selectedDialogUser && activeProject && (
                <Suspense fallback={<LazyPanelFallback />}>
                  <DialogPanel
                    key={`dialog-${selectedDialogUser?.userId || 'none'}`}
                    projectId={activeProject.id}
                    selectedTokenId={selectedDatabaseTokenId}
                    user={selectedDialogUser}
                    onClose={handleCloseDialogPanel}
                    onSelectUser={handleSelectDialogUser}
                  />
                </Suspense>
              )
            }
            userDetailsContent={
              selectedUserDetails && activeProject && (
                <Suspense fallback={<LazyPanelFallback />}>
                  <UserDetailsPanel
                    key={`userdetails-${selectedUserDetails?.userId || 'none'}`}
                    projectId={activeProject.id}
                    selectedTokenId={selectedDatabaseTokenId}
                    user={selectedUserDetails}
                    onClose={handleCloseUserDetailsPanel}
                    onOpenDialog={handleOpenDialogPanel}
                    onSelectUser={handleSelectUserDetails}
                  />
                </Suspense>
              )
            }
            onConfigChange={setFlexibleLayoutConfig}
            hideOnMobile={isMobile}
            currentTab={currentTab}
          />
        </SimpleLayoutCustomizer>
          </div>
        </div>
        </UserMessagesLiveProvider>
      );
    }

    return null;
  };

  return (
    <>
      {/** Запрос на добавление элемента действует только внутри текущего редактора. */}
      <PaletteRequestProvider>
      <CanvasZoomSlotProvider>
      {useFlexibleLayout ? (
        renderFlexibleLayoutContent()
      ) : (
        <UserMessagesLiveProvider projectId={activeProject.id}>
        <AdaptiveLayout
          config={layoutConfig}
          header={
            <AdaptiveHeader
              config={layoutConfig}
              projectName={activeProject.name}
              projects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
              currentProjectId={activeProject.id}
              onProjectChange={handleProjectSelect}
              currentTab={currentTab}
              onTabChange={handleTabChange}
              onExport={() => { }}
              onSaveAsTemplate={handleSaveAsTemplate}
              onLoadTemplate={handleLoadTemplate}
              onLayoutSettings={() => setShowLayoutManager(true)}
              onToggleHeader={handleToggleHeader}
              onToggleSidebar={handleToggleSidebar}
              onToggleProperties={handleToggleProperties}
              onToggleCanvas={handleToggleCanvas}
              onToggleCode={handleToggleCodePanel}
              onToggleCodeEditor={handleToggleCodeEditor}
              headerVisible={flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible ?? true}
              sidebarVisible={flexibleLayoutConfig.elements.find(el => el.id === 'sidebar')?.visible ?? true}
              propertiesVisible={flexibleLayoutConfig.elements.find(el => el.id === 'properties')?.visible ?? true}
              canvasVisible={flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible ?? true}
              codeVisible={codePanelVisible}
              codeEditorVisible={codeEditorVisible}
              onOpenMobileSidebar={() => isMobile ? setMobilePaletteOpen(true) : setShowMobileSidebar(true)}
              onOpenMobileProperties={() => setShowMobileProperties(true)}
              isCurrentProjectArchived={isCurrentProjectArchived}
              onUnarchiveCurrentProject={handleUnarchiveCurrentProject}
              isUnarchivePending={isUnarchivePending}
              adminModeContent={isAdminEditor ? <AdminProjectBanner embedded projectId={projectId} onBack={() => setLocation('/admin/users')} /> : undefined}
            />
          }
          sidebar={
            currentTab === 'editor' ? (
              <ComponentsSidebar
                onComponentDrag={handleComponentDrag}
                onComponentAdd={handleComponentAdd}
                onLayoutChange={updateLayoutConfig}
                onGoToProjects={handleGoToProjects}
                onProjectSelect={handleProjectSelect}
                currentProjectId={activeProject?.id}
                activeSheetId={botDataWithSheets?.activeSheetId}
                onToggleCanvas={handleToggleCanvas}
                onToggleHeader={handleToggleHeader}
                onToggleProperties={handleToggleProperties}
                onShowFullLayout={() => {
                  setFlexibleLayoutConfig(prev => ({
                    ...prev,
                    elements: prev.elements.map(element => ({ ...element, visible: true }))
                  }))
                }}
                canvasVisible={flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible ?? true}
                headerVisible={flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible ?? true}
                propertiesVisible={flexibleLayoutConfig.elements.find(el => el.id === 'properties')?.visible ?? true}
                showLayoutButtons={!flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible && !flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible}
                onSheetAdd={handleSheetAdd}
                onSheetDelete={handleSheetDelete}
                onSheetRename={handleSheetRename}
                onSheetDuplicate={handleSheetDuplicate}
                onSheetSelect={handleSheetSelect}
                isMobile={isMobile}
                onClose={handleToggleSidebar}
                onNodeFocus={handleNodeFocusWithUrl}
              />
            ) : null
          }
          canvas={
            <div className="h-full">
              {currentTab === 'editor' ? (
                <Canvas
                  botData={botDataWithSheets || undefined}
                  onBotDataUpdate={handleBotDataUpdate}
                  nodes={nodes}
                  selectedNodeId={selectedNodeId}
                  onNodeSelect={handleNodeSelect}
                  onHttpStatusBranch={handleHttpStatusBranch}
                  onNodeAdd={addNode}
                  onNodeDelete={handleNodeDelete}
                  onNodesDelete={handleNodesDelete}
                  onNodeDuplicate={handleNodeDuplicate}
                  onNodeMove={handleNodeMove}
                  onNodeMoveStart={handleNodeMoveStart}
                  onNodeMoveEnd={handleNodeMoveEnd}
                  onNodeMoveCancel={handleNodeMoveCancel}
                  onNodesUpdate={updateNodes}
                  onUndo={undo}
                  onRedo={redo}
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onSave={() => saveProject({ restartOnUpdate: true })}
                  onSaveWithNote={(note) => saveProject({ restartOnUpdate: true, commitMessage: note })}
                  isSaving={updateProjectMutation.isPending}
                  autosave={autosave}
                  onAutosaveChange={setAutosave}
                  onCopyToClipboard={copyToClipboard}
                  onPasteFromClipboard={pasteFromClipboard}
                  hasClipboardData={hasClipboardData()}
                  onToggleHeader={handleToggleHeader}
                  onToggleSidebar={handleToggleSidebar}
                  onToggleProperties={handleToggleProperties}
                  onToggleCanvas={handleToggleCanvas}
                  headerVisible={flexibleLayoutConfig.elements.find(el => el.id === 'header')?.visible ?? true}
                  sidebarVisible={flexibleLayoutConfig.elements.find(el => el.id === 'sidebar')?.visible ?? true}
                  propertiesVisible={flexibleLayoutConfig.elements.find(el => el.id === 'properties')?.visible ?? true}
                  canvasVisible={flexibleLayoutConfig.elements.find(el => el.id === 'canvas')?.visible ?? true}
                  onOpenMobileProperties={handleOpenMobileProperties}
                  mobilePalette={isMobile ? mobileSidebar : undefined}
                  onOpenMobileSidebar={isMobile ? undefined : handleOpenMobileSidebar}
                  onActionLog={handleActionLog}
                  actionHistory={actionHistory}
                  onActionHistoryRemove={(ids) => setActionHistory((prev: ActionHistoryItem[]) => prev.filter(a => !ids.has(a.id)))}
                  onConnectionDelete={handleConnectionDelete}
                  onConnectionCreate={saveToHistory}
                  autoFitOnLoad
                  suppressAutoFit={canvasView === 'json' || suppressRemoteAutoFit}
                  fitTrigger={fitTrigger}
                  focusNodeId={focusNodeId}
                  addedCollectionNodeId={addedCollectionNodeId}
                  onCollectionNodeShown={clearAddedCollectionNode}
                  onNodeSizesChange={handleNodeSizesChange}
                  highlightNodeId={highlightNodeId}
                  onAutoLayout={handleAutoLayout}
                  projectId={activeProject?.id}
                  projects={allProjects.map((p) => ({ id: p.id, name: p.name, ownerId: p.ownerId, data: p.data }))}
                  onPortalNavigate={navigateToPortalNode}
                  onRestoreVersion={discardLocalChanges}
                />
              ) : currentTab === 'bot' ? (
                <div className="h-full p-6 bg-background overflow-auto">
                  <div className="max-w-2xl mx-auto">
                    <BotControl
                      projectId={activeProject.id}
                      projectName={activeProject.name}
                      onBotStarted={handleOpenCodePanel}
                    />
                  </div>
                </div>
              ) : currentTab === 'users' ? (
                <div className="h-full">
                  <Suspense fallback={<LazyPanelFallback />}>
                    <UserDatabasePanel
                      projectId={activeProject.id}
                      projectName={activeProject.name}
                      onOpenDialogPanel={handleOpenDialogPanel}
                      onOpenUserDetailsPanel={handleOpenUserDetailsPanel}
                      onNavigateToDialog={(user) => { if (user.tokenId) setSelectedDatabaseTokenId(user.tokenId); setPendingDialogUser(user); handleTabChange('dialogs'); }}
                      selectedTokenId={selectedDatabaseTokenId}
                      onSelectToken={setSelectedDatabaseTokenId}
                      allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                      onProjectChange={(projectId) => {
                        setSelectedDatabaseTokenId(null);
                        setLocation(`/projects/${projectId}`);
                      }}
                    />
                  </Suspense>
                </div>
              ) : currentTab === 'broadcast' ? (
                <div className="h-full">
                  <Suspense fallback={<LazyPanelFallback />}>
                    <BroadcastPanel
                      projectId={activeProject.id}
                      selectedTokenId={selectedDatabaseTokenId}
                      onSelectToken={setSelectedDatabaseTokenId}
                    />
                  </Suspense>
                </div>
              ) : currentTab === 'analytics' ? (
                <div className="h-full overflow-hidden">
                  <Suspense fallback={<LazyPanelFallback />}>
                    <AnalyticsPanel
                      projectId={activeProject.id}
                      selectedTokenId={selectedDatabaseTokenId}
                      onSelectToken={setSelectedDatabaseTokenId}
                    />
                  </Suspense>
                </div>
              ) : currentTab === 'tables' ? (
                <div className="h-full overflow-hidden">
                  <Suspense fallback={<LazyPanelFallback />}>
                    <TablesPanel
                  sheets={botDataWithSheets?.sheets}
                      projectId={activeProject.id}
                      selectedTokenId={selectedDatabaseTokenId}
                      onSelectToken={setSelectedDatabaseTokenId}
                      allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                      onProjectChange={(projectId) => {
                        setSelectedDatabaseTokenId(null);
                        setLocation(`/projects/${projectId}`);
                      }}
                    />
                  </Suspense>
                </div>
              ) : currentTab === 'files' ? (
                <div className="h-full overflow-hidden">
                  <Suspense fallback={<LazyPanelFallback />}>
                    <FilesTabPage
                      projectId={activeProject.id}
                      selectedTokenId={selectedDatabaseTokenId}
                      onSelectToken={setSelectedDatabaseTokenId}
                      allProjects={allProjects.map((p) => ({ id: p.id, name: p.name }))}
                      onProjectChange={(projectId) => {
                        setSelectedDatabaseTokenId(null);
                        setLocation(`/projects/${projectId}`);
                      }}
                      onNodeUpdate={handleNodeUpdateWithSheets}
                      allSheets={botDataWithSheets?.sheets}
                      attachTarget={filesAttachTarget}
                      onSwitchToCanvas={() => setCurrentTab('editor')}
                      onFocusNode={(nodeId) => { setCurrentTab('editor'); navigateToPortalNode(nodeId); }}
                      onSetActiveSheet={(sheetId) => {
                        if (botDataWithSheets) setBotDataWithSheets({ ...botDataWithSheets, activeSheetId: sheetId });
                      }}
                      onSelectNode={(nodeId) => setSelectedNodeId(nodeId)}
                    />
                  </Suspense>
                </div>
              ) : currentTab === 'export' ? null : null}
            </div>
          }
          properties={
            currentTab === 'editor' ? (
              <PropertiesPanel
                projectId={activeProject.id}
                selectedNode={selectedNode}
                allNodes={nodes}
                allSheets={botDataWithSheets?.sheets || []}
                currentSheetId={botDataWithSheets?.activeSheetId || undefined}
                onNodeUpdate={handleNodeUpdateWithSheets}
                onHttpStatusBranch={handleHttpStatusBranch}
                onNodeDataReplace={handleNodeDataReplace}
                onNodeTypeChange={handleNodeTypeChange}
                onNodeIdChange={handleNodeIdChange}
                onButtonAdd={handleButtonAdd}
                onButtonUpdate={handleButtonUpdate}
                onButtonDelete={handleButtonDelete}
                onNodeAdd={addNode}
                onNodeDelete={handleNodeDelete}
                onActionLog={handleActionLog}
                focusButtonId={focusButtonId}
              />
            ) : null
          }
        />
        </UserMessagesLiveProvider>
      )}
      </CanvasZoomSlotProvider>
      </PaletteRequestProvider>

      <StartPet tab={currentTab} />

      {showLayoutManager && (
        <LayoutManager
          config={layoutConfig}
          onConfigChange={updateLayoutConfig}
          onApply={applyLayoutConfig}
          onReset={resetLayoutConfig}
        />
      )}

      <SaveTemplateModal
        isOpen={showSaveTemplate}
        onClose={() => setShowSaveTemplate(false)}
        botData={(botDataWithSheets || getBotData()) as any}
        projectName={activeProject.name}
      />


      {/* Мобильный sidebar */}
      <Sheet open={!isMobile && showMobileSidebar && currentTab === 'editor'} onOpenChange={setShowMobileSidebar}>
        <SheetContent side="left" className="p-0 w-80 [&>button[data-testid='button-sheet-close']]:hidden" aria-describedby={undefined}>
          <SheetHeader className="sr-only">
            <SheetTitle>Компоненты</SheetTitle>
          </SheetHeader>
          <div className="h-full overflow-auto">
            {mobileSidebar}
          </div>
        </SheetContent>
      </Sheet>

      {/* Мобильная панель свойств - полноэкранная на мобильных */}
      <MobilePropertiesSheet
        open={showMobileProperties && currentTab === 'editor'}
        onOpenChange={setShowMobileProperties}
      >
        {propertiesContent}
      </MobilePropertiesSheet>

    </>
  );
}


