/** @fileoverview Единые команды копирования и удаления одиночного и группового выделения. */

/** Параметры команд выделения, одинаковые для клавиатуры и панели группы. */
export interface CanvasSelectionCommands {
  /** Выделенные рамкой или Shift-кликом узлы имеют приоритет над одиночным выделением. */
  selectedIds: ReadonlySet<string>;
  /** Одиночный выбранный узел. */
  selectedId?: string | null;
  /** Копирует группу в межпроектный буфер. */
  copy?: (ids: string[]) => unknown;
  /** Удаляет выбранный узел. */
  remove?: (id: string) => void;
  /** Удаляет группу одним действием истории. */
  removeMany?: (ids: string[]) => void;
  /** Очищает групповое выделение после удаления. */
  clear: () => void;
  /** Переключает инструмент рамки клавишей M вне полей ввода. */
  toggleMarquee?: () => void;
}

/** Возвращает владельца текстового ввода, которому холст не должен перехватывать команды. */
export function isCanvasTextInput(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest(
    'input,textarea,select,[contenteditable]:not([contenteditable="false"]),.monaco-editor,[data-properties-panel]',
  );
}

/**
 * Применяет команды к фактическому выделению, сохраняя обычное поведение Ctrl+C → Ctrl+V.
 * @returns Признак обработанного сочетания.
 */
export function handleCanvasSelectionShortcut(event: KeyboardEvent, commands: CanvasSelectionCommands): boolean {
  if (isCanvasTextInput(event.target) || event.isComposing || event.altKey) return false;
  /** Физическая клавиша M работает также в русской раскладке. */
  if (!event.ctrlKey && !event.metaKey && !event.shiftKey &&
    (event.code === 'KeyM' || /^[mь]$/i.test(event.key)) && commands.toggleMarquee) {
    event.preventDefault();
    commands.toggleMarquee();
    return true;
  }
  const copy = (event.ctrlKey || event.metaKey) && (event.code === 'KeyC' || /^[cс]$/i.test(event.key));
  const remove = event.key === 'Delete' && !event.ctrlKey && !event.metaKey;
  if (!copy && !remove) return false;
  const ids = commands.selectedIds.size ? [...commands.selectedIds] : commands.selectedId ? [commands.selectedId] : [];
  if (!ids.length || (copy ? !commands.copy : !commands.remove && !commands.removeMany)) return false;
  event.preventDefault();
  event.stopPropagation();
  if (copy) commands.copy?.(ids);
  else {
    if (commands.removeMany) commands.removeMany(ids);
    else ids.forEach(id => commands.remove?.(id));
    commands.clear();
  }
  return true;
}
