/** @fileoverview Проверка стабильных строк, актуальных обработчиков и сохранения форматирования терминала. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { TerminalLogRowLine } from './TerminalLogRow';
import { VirtualTerminalLogRow } from './VirtualTerminalLogRow';
import { formatTerminalRowTime } from './terminal-row-time';
const parsed = vi.hoisted(() => vi.fn());
vi.mock('ansi-to-react', () => ({ default: ({ children }: { /** Текст для разбора ANSI. */ children: string }) => { parsed(children); return <span>{children}</span>; } }));
afterEach(() => { cleanup(); parsed.mockClear(); });

it('не разбирает старую ANSI-строку при новом callback, выделении и добавлении соседней строки', () => {
  const line: TerminalLogRowLine = { id: 'one', content: '[12:34:56] готово', type: 'stdout', timestamp: new Date(2026, 0, 2, 12, 34, 56) };
  const register = vi.fn(), first = vi.fn(), next = vi.fn();
  const props = { line, even: false, selected: false, isCurrentMatch: false, textClass: 'text-foreground', stderrClass: 'text-red-500', registerRow: register };
  const view = render(<VirtualTerminalLogRow {...props} onLineClick={first} />);
  expect(parsed).toHaveBeenCalledTimes(1);
  view.rerender(<><VirtualTerminalLogRow {...props} selected onLineClick={next} /><div>Новая соседняя строка</div></>);
  expect(parsed).toHaveBeenCalledTimes(1);
  expect(register).toHaveBeenCalledTimes(1);
  const row = screen.getByRole('button');
  expect(row.className).toContain('bg-primary/10');
  fireEvent.click(row);
  fireEvent.keyDown(row, { key: 'Enter' });
  expect(first).not.toHaveBeenCalled();
  expect(next.mock.calls).toEqual([['one'], ['one']]);
  view.rerender(<VirtualTerminalLogRow {...props} searchQuery="готово" onLineClick={next} />);
  expect(view.container.querySelector('mark')).toHaveTextContent('готово');
  view.unmount();
  expect(register.mock.lastCall).toEqual(['one', null]);
});

it('общие Intl-форматтеры сохраняют локальное русское время, дату и подсказку', () => {
  const date = new Date(2026, 0, 2, 12, 34, 56);
  const formatted = formatTerminalRowTime(date, true);
  expect(formatted.time).toBe(date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  expect(formatted.title).toBe(date.toLocaleString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  expect(formatted.day).toBe(date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' }));
  expect(formatTerminalRowTime(undefined)).toEqual({ time: '', title: undefined, day: '', iso: undefined });
});
