/** @fileoverview Ленивое подключение данных генератора только к реально открытому представлению кода. */
import { useRef } from 'react';
import type { BotData } from '@shared/schema';

/** Минимальный элемент макета для проверки фактической видимости. */
interface CodeLayoutElement {
  /** Вид содержимого области. */
  type: string;
  /** Отображается ли область макетом. */
  visible?: boolean;
}
/** Состояние навигации и областей, способных отображать код. */
interface CodeWorkspaceActivity {
  /** Текущая вкладка редактора. */
  currentTab: string;
  /** Используется ли гибкий макет. */
  useFlexibleLayout: boolean;
  /** Фактически отображаемые области. */
  elements: readonly CodeLayoutElement[];
  /** Панель файлов заменяет обычный сайдбар. */
  codePanelVisible: boolean;
  /** Редактор кода заменяет обычный холст. */
  codeEditorVisible: boolean;
  /** Боковые области скрыты мобильным макетом. */
  hideSidePanels?: boolean;
}
/** Пустой стабильный снимок до первого открытия кода. */
const EMPTY_CODE_DATA = { nodes: [] } as BotData;

/**
 * Отличает открытый код от флагов областей, скрытых текущим макетом.
 * @param state - Текущая навигация и видимость областей.
 * @returns Нужно ли подключать генератор и панели кода.
 */
export function isCodeWorkspaceVisible(state: CodeWorkspaceActivity): boolean {
  if (!state.useFlexibleLayout) return state.currentTab === 'export';
  return state.elements.some(element => element.visible && (
    element.type === 'code' || element.type === 'codeEditor'
    || (element.type === 'canvas' && state.codeEditorVisible)
    || (element.type === 'sidebar' && !state.hideSidePanels && state.codePanelVisible)
  ));
}

/**
 * Не передаёт скрытому генератору новые снимки проекта на каждом движении узла.
 * @param state - Фактическая видимость представления кода.
 * @param botData - Последние данные проекта.
 * @returns Признак активности и последний открытый снимок без копирования проекта.
 */
export function useCodeWorkspaceActivity(state: CodeWorkspaceActivity, botData?: BotData) {
  const enabled = isCodeWorkspaceVisible(state);
  const snapshot = useRef(EMPTY_CODE_DATA);
  if (enabled && botData) snapshot.current = botData;
  return { enabled, botData: snapshot.current };
}
