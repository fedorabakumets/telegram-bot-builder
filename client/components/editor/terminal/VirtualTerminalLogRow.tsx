/** @fileoverview Стабильные обработчики виртуальной строки без повторного рендера ANSI при добавлении логов. */
import { useCallback, useLayoutEffect, useRef } from 'react';
import { TerminalLogRow, type TerminalLogRowProps } from './TerminalLogRow';

/** Свойства строки с регистрацией измерений виртуализатора. */
interface VirtualTerminalLogRowProps extends Omit<TerminalLogRowProps, 'onClick' | 'rowRef'> {
  /** Актуальный обработчик выбора строки, включая замену callback родителем. */
  onLineClick?: (id: string) => void;
  /** Стабильная регистрация DOM строки и освобождение ResizeObserver при размонтировании. */
  registerRow: (id: string, element: HTMLDivElement | null) => void;
}

/**
 * Передаёт мемоизированной строке стабильные click/ref при неизменном идентификаторе.
 * @param props - Строка, оформление и обработчики виртуального списка.
 * @returns Строка без дополнительного DOM-контейнера.
 */
export function VirtualTerminalLogRow({ onLineClick, registerRow, ...props }: VirtualTerminalLogRowProps) {
  const latestClick = useRef(onLineClick);
  useLayoutEffect(() => { latestClick.current = onLineClick; }, [onLineClick]);
  const id = props.line.id;
  const onClick = useCallback(() => latestClick.current?.(id), [id]);
  const rowRef = useCallback((element: HTMLDivElement | null) => registerRow(id, element), [id, registerRow]);
  return <TerminalLogRow {...props} onClick={onClick} rowRef={rowRef} />;
}
