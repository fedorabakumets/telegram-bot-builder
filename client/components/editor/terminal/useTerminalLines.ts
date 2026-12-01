/**
 * @fileoverview Хук для управления строками терминала
 *
 * Читает строки напрямую из BotLogsContext без промежуточного useState,
 * что устраняет двойное хранение и рассинхронизацию при переключении вкладок.
 *
 * @module useTerminalLines
 */

import { useEffect, useRef } from "react";
import { useBotLogLines } from "@/components/editor/bot/contexts/bot-logs-context";
import { TerminalLine } from "./terminalTypes";

/** Стабильная пустая выборка для ещё не выбранной вкладки терминала. */
const EMPTY_LINES: TerminalLine[] = [];

/** Результат хука useTerminalLines */
interface UseTerminalLinesResult {
  /** Строки терминала из контекста */
  lines: TerminalLine[];
  /** Ссылка на контейнер вывода для автопрокрутки */
  outputContainerRef: React.RefObject<HTMLDivElement>;
  /**
   * No-op для обратной совместимости — управление строками через контекст
   * @param _lines - Игнорируется
   */
  setLines: (
    _lines: TerminalLine[] | ((_prev: TerminalLine[]) => TerminalLine[])
  ) => void;
}

/**
 * Хук для управления строками терминала
 * @param logKey - Ключ для доступа к логам в контексте
 * @param autoScroll - Принудительно прокручивать живой поток
 * @returns Объект со строками, ссылкой на контейнер и no-op setLines
 */
export function useTerminalLines(logKey: string | null, autoScroll = true): UseTerminalLinesResult {
  const outputContainerRef = useRef<HTMLDivElement>(null);

  // Читаем строки напрямую из контекста — без промежуточного useState
  /** Чужой бот не подписывает терминал на общий поток обновлений. */
  const selectedLines = useBotLogLines(logKey);
  const lines = logKey ? selectedLines : EMPTY_LINES;

  // Автопрокрутка к последней строке при изменении логов
  useEffect(() => {
    if (!autoScroll) return;
    if (outputContainerRef.current) {
      outputContainerRef.current.scrollTop =
        outputContainerRef.current.scrollHeight;
    }
  }, [lines, autoScroll]);

  /**
   * No-op: управление строками осуществляется через контекст
   * clearTerminal вызывает clearLogs из контекста напрямую в useTerminalMethods
   */
  const setLines = (
    _lines: TerminalLine[] | ((_prev: TerminalLine[]) => TerminalLine[])
  ): void => {};

  return {
    lines,
    outputContainerRef,
    setLines,
  };
}
