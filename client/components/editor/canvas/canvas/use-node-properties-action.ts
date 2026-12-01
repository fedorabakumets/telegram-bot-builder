/** @fileoverview Явное открытие свойств узла в настольном и мобильном редакторе. */
import { useCallback } from 'react';
import { getIsMobile } from '@/components/editor/header/hooks/use-mobile';

/** Обработчики существующих панелей редактора. */
interface NodePropertiesActionOptions {
  /** Выбирает узел, свойства которого нужно показать. */
  onNodeSelect: (nodeId: string) => void;
  /** Открывает мобильный экран настроек. */
  onOpenMobileProperties?: () => void;
  /** Переключает настольную панель свойств. */
  onToggleProperties?: () => void;
  /** Текущая видимость настольной панели. */
  propertiesVisible?: boolean;
}

/**
 * Открывает настройки даже для уже выбранной ноды с закрытой панелью.
 * @param options - Выбор узла и управление панелями редактора.
 * @returns Стабильный обработчик действия контекстного меню.
 */
export function useNodePropertiesAction({ onNodeSelect, onOpenMobileProperties,
  onToggleProperties, propertiesVisible }: NodePropertiesActionOptions) {
  return useCallback((nodeId: string) => {
    onNodeSelect(nodeId);
    if (getIsMobile()) {
      onOpenMobileProperties?.();
    } else if (propertiesVisible === false) {
      onToggleProperties?.();
    }
  }, [onNodeSelect, onOpenMobileProperties, onToggleProperties, propertiesVisible]);
}
