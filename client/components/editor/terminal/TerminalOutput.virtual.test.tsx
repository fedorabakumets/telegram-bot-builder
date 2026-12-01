/** @fileoverview Ограниченный DOM, поиск вне окна, пауза потока и переменная геометрия настоящего журнала. */
import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TerminalOutput } from './TerminalOutput';
import { cleanupTerminalGeometry, installTerminalGeometry, measureTerminal, rowHeights,
  terminalLines, terminalSize, terminalView } from './terminal-virtual-test-fixture';

beforeEach(installTerminalGeometry);
afterEach(cleanupTerminalGeometry);

it('показывает конечное окно тысяч строк, сохраняет выбор и следует за новыми строками', () => {
  const view = terminalView(); const select = vi.fn();
  view.rerender(<TerminalOutput {...view.props} onLineClick={select} />);
  measureTerminal();
  expect(view.rows().length).toBeLessThan(60);
  expect(view.rows().some(row => row.dataset.lineId === 'row-999')).toBe(true);
  fireEvent.click(view.container.querySelector('[data-line-id="row-999"]')!);
  expect(select).toHaveBeenCalledWith('row-999');
  view.rerender(<TerminalOutput {...view.props} lines={terminalLines(1001)} />);
  measureTerminal();
  expect(view.rows().some(row => row.dataset.lineId === 'row-1000')).toBe(true);
  expect(view.rows().length).toBeLessThan(60);
});

it('переходит к поиску вне окна и не возвращается к хвосту после поступления строк', () => {
  const view = terminalView();
  view.rerender(<TerminalOutput {...view.props} currentMatchLineId="row-100" shouldScrollToMatch searchQuery="100" />);
  measureTerminal();
  expect(view.rows().map(row => row.dataset.lineId)).toContain('row-100');
  const above = view.rows().find(row => Number(row.dataset.lineId!.slice(4)) < 100)!;
  rowHeights.set(above.dataset.lineId!, 336); measureTerminal();
  const target = view.container.querySelector('[data-line-id="row-100"]')!;
  const top = Number.parseFloat((target.parentElement as HTMLElement).style.top);
  expect(top).toBeGreaterThanOrEqual(view.ref.current!.scrollTop);
  expect(top).toBeLessThan(view.ref.current!.scrollTop + terminalSize.height);
  view.rerender(<TerminalOutput {...view.props} lines={terminalLines(1001)} currentMatchLineId="row-100" shouldScrollToMatch searchQuery="100" />);
  expect(view.rows().some(row => row.dataset.lineId === 'row-100')).toBe(true);
  expect(view.rows().some(row => row.dataset.lineId === 'row-1000')).toBe(false);
  fireEvent.click(view.getByRole('button', { name: /Новые строки:/ }));
  expect(view.rows().some(row => row.dataset.lineId === 'row-1000')).toBe(true);
});

it('пауза сохраняет строку при росте предыдущей строки и вытеснении начала буфера', () => {
  const view = terminalView();
  view.ref.current!.scrollTop = 18000; fireEvent.scroll(view.ref.current!);
  const before = view.ref.current!.scrollTop;
  rowHeights.set('row-495', 136); measureTerminal();
  expect(view.ref.current!.scrollTop).toBe(before + 100);
  view.rerender(<TerminalOutput {...view.props} lines={view.props.lines.slice(1)} />);
  expect(view.ref.current!.scrollTop).toBe(before + 100 - 36);
  expect(view.rows().length).toBeLessThan(60);
});

it('скрытая нулевая область остаётся ограниченной, а открытие и resize сохраняют хвост', () => {
  terminalSize.height = 0; terminalSize.width = 0;
  const view = terminalView();
  expect(view.rows().length).toBeLessThan(60);
  terminalSize.height = 300; terminalSize.width = 500; measureTerminal();
  expect(view.rows().some(row => row.dataset.lineId === 'row-999')).toBe(true);
  rowHeights.set('row-999', 180); measureTerminal();
  const total = Number.parseFloat((view.ref.current!.firstElementChild as HTMLElement).style.height);
  expect(view.ref.current!.scrollTop).toBe(total - terminalSize.height);
  terminalSize.width = 300; measureTerminal();
  expect(Number.parseFloat((view.ref.current!.firstElementChild as HTMLElement).style.height)).toBe(total);
  expect(view.rows().length).toBeLessThan(60);
  expect(view.rows().some(row => row.dataset.lineId === 'row-999')).toBe(true);
});

it('повторно измеряет строки без события RO после смены оформления и сохраняет DOM строки деталей', () => {
  const view = terminalView();
  rowHeights.set('row-999', 180); measureTerminal();
  const total = Number.parseFloat((view.ref.current!.firstElementChild as HTMLElement).style.height);
  view.rerender(<TerminalOutput {...view.props} searchQuery="Запись" selectedLineId="row-5" />);
  expect(Number.parseFloat((view.ref.current!.firstElementChild as HTMLElement).style.height)).toBe(total);
  expect(view.container.querySelector('[data-line-id="row-5"]')).not.toBeNull();
  expect(view.rows().length).toBeLessThan(60);
});

it('нулевой scroll скрытой панели не возобновляет приостановленный поток', () => {
  const view = terminalView();
  view.ref.current!.scrollTop = 18000; fireEvent.scroll(view.ref.current!);
  terminalSize.height = 0;
  Object.defineProperty(view.ref.current!, 'scrollHeight', { configurable: true, value: 0 });
  view.ref.current!.scrollTop = 0; fireEvent.scroll(view.ref.current!);
  view.rerender(<TerminalOutput {...view.props} lines={terminalLines(1001)} />);
  expect(view.getByRole('button', { name: /Новые строки:/ })).toBeInTheDocument();
  delete (view.ref.current! as unknown as Record<string, unknown>).scrollHeight;
  terminalSize.height = 200; measureTerminal();
  expect(view.rows().some(row => row.dataset.lineId === 'row-1000')).toBe(false);
});
