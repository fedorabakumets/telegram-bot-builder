/** @fileoverview Передача выделения от исходной группы к узлам точной транзакции вставки. */
import { useCallback } from 'react';

/** Совместимый контракт вставки с необязательным получателем новых идентификаторов. */
export type PasteCanvasNodes = (x?: number, y?: number, onInserted?: (ids: string[]) => void) => void | boolean;

/** Выделяет вставленную группу вместо прежней, сохраняя совместимость старых обработчиков. */
export function useCanvasPaste(paste: PasteCanvasNodes | undefined, clear: () => void,
  select: (ids: Set<string>) => void) {
  return useCallback((x?: number, y?: number) => {
    if (!paste) return;
    /** Старый обработчик без результата также не оставляет опасное выделение исходных узлов. */
    clear();
    return paste(x, y, ids => select(new Set(ids)));
  }, [paste, clear, select]);
}
