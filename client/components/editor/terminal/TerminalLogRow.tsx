/**
 * @fileoverview Одна строка таблицы логов (время · уровень · данные)
 * @module terminal/TerminalLogRow
 */

import Ansi from 'ansi-to-react';
import { memo, useMemo } from 'react';
import { formatTerminalRowTime } from './terminal-row-time';
import {
  stripLeadingTimestamp,
  highlightLogMatches,
  LOG_ROW_GRID,
} from './terminal-output-format';

/** Строка лога */
export interface TerminalLogRowLine {
  /** ID */
  id: string;
  /** Текст */
  content: string;
  /** Поток */
  type: 'stdout' | 'stderr';
  /** Время */
  timestamp?: Date;
}

/** Пропсы строки */
export interface TerminalLogRowProps {
  /** Дополнять время датой для многодневного диапазона */
  showDate?: boolean;
  /** Данные строки */
  line: TerminalLogRowLine;
  /** Чётная строка (зебра) */
  even: boolean;
  /** Выбрана */
  selected: boolean;
  /** Текущее совпадение поиска */
  isCurrentMatch: boolean;
  /** Поисковый запрос */
  searchQuery?: string;
  /** Класс текста stdout */
  textClass: string;
  /** Класс текста stderr */
  stderrClass: string;
  /** Клик */
  onClick: () => void;
  /** Ref для скролла к совпадению */
  rowRef: (el: HTMLDivElement | null) => void;
}

/**
 * Строка лога с ровными колонками и бейджем уровня
 * @param props - Свойства
 * @returns JSX элемент
 */
export const TerminalLogRow = memo(function TerminalLogRow({
  showDate,
  line,
  even,
  selected,
  isCurrentMatch,
  searchQuery,
  textClass,
  stderrClass,
  onClick,
  rowRef,
}: TerminalLogRowProps) {
  const isErr = line.type === 'stderr';
  const body = stripLeadingTimestamp(line.content);
  /** Выделение строки не запускает повторный ANSI-разбор неизменного текста. */
  const ansiBody = useMemo(() => <Ansi>{body}</Ansi>, [body]);
  const renderedBody = useMemo(() => searchQuery ? highlightLogMatches(body, searchQuery, isCurrentMatch) : ansiBody, [body, searchQuery, isCurrentMatch, ansiBody]);
  const formattedTime = useMemo(() => formatTerminalRowTime(line.timestamp, showDate), [line.timestamp, showDate]);

  return (
    <div
      ref={rowRef}
      role="button"
      tabIndex={0}
      data-line-id={line.id}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={[
        'grid items-start cursor-pointer border-b border-border/15 py-1.5',
        LOG_ROW_GRID,
        'transition-colors outline-none focus-visible:bg-muted/40',
        even ? 'bg-muted/[0.04]' : '',
        selected ? 'bg-primary/10 ring-1 ring-inset ring-primary/25' : 'hover:bg-muted/20',
      ].join(' ')}
    >
      <time
        className="pt-0.5 font-mono text-[11px] leading-4 tabular-nums text-muted-foreground/70 whitespace-nowrap"
        dateTime={formattedTime.iso}
        title={formattedTime.title}
      >
        {showDate && line.timestamp && <span className="block text-[10px]">
          {formattedTime.day}
        </span>}
        {formattedTime.time}
      </time>
      <span className="pt-0.5 flex justify-start">
        <span
          className={[
            'inline-flex h-4 min-w-[2.5rem] items-center justify-center rounded px-1',
            'text-[9px] font-semibold uppercase tracking-wide leading-none',
            isErr
              ? 'bg-red-500/12 text-red-500 dark:text-red-400'
              : 'bg-muted/60 text-muted-foreground',
          ].join(' ')}
        >
          {isErr ? 'err' : 'info'}
        </span>
      </span>
      <div
        className={[
          'min-w-0 text-[12px] leading-5 break-words [overflow-wrap:anywhere]',
          isErr ? stderrClass : textClass,
        ].join(' ')}
      >
        {renderedBody}
      </div>
    </div>
  );
});
