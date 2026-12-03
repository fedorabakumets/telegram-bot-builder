/** @fileoverview Проверка доступных путей, буквального вывода и раскрытия результата последнего прогона HTTP. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { copyTextToClipboard } from '@/utils/copy-text';
import { HttpTestResponseViewer } from './http-test-response-viewer';

vi.mock('@/utils/copy-text', () => ({ copyTextToClipboard: vi.fn() }));
/** Метаданные сохранённого ответа, общие для тестов разных форматов. */
const sample = { status: 200, durationMs: 42, capturedAt: '2026-12-03T08:13:52.202Z', format: 'json' as const };

afterEach(() => { cleanup(); vi.resetAllMocks(); });

it('копирует шаблон поля getMe с текущим именем переменной и показывает время последнего прогона', async () => {
  vi.mocked(copyTextToClipboard).mockResolvedValue(true);
  const result = { ...sample, body: { ok: true, result: { first_name: 'Тестовый бот' } } };
  const view = render(<HttpTestResponseViewer result={result} responseVariable="response" />);
  expect(screen.getByText('HTTP 200')).toBeVisible();
  expect(screen.getByText('42 мс')).toBeVisible();
  expect(view.container.querySelector('time')).toHaveAttribute('dateTime', sample.capturedAt);
  fireEvent.click(screen.getByRole('button', { name: 'Скопировать путь {response.result.first_name}' }));
  expect(await screen.findByText('Путь скопирован')).toBeVisible();
  expect(copyTextToClipboard).toHaveBeenCalledWith('{response.result.first_name}');
  view.rerender(<HttpTestResponseViewer result={result} responseVariable="ответ_2" />);
  expect(screen.getByRole('button', { name: 'Скопировать путь {ответ_2.result.first_name}' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Скопировать путь {response.result.first_name}' })).toBeNull();
});

it('показывает произвольные ключи буквально, копирует только представимые пути и поддерживает индексы корневого массива', async () => {
  vi.mocked(copyTextToClipboard).mockResolvedValue(false);
  const body = [{ имя: 'пример', 'foo.bar': { x: 1 }, 'bad key': 0, 'bad[0]': 1, 'bad-key': 2, '': 3 }];
  const view = render(<HttpTestResponseViewer result={{ ...sample, body }} responseVariable="rows" />);
  fireEvent.click(screen.getByRole('button', { name: 'Развернуть "foo.bar"' }));
  expect(screen.getByText('x')).toBeVisible();
  expect(screen.getAllByRole('button', { name: /^Скопировать путь/ })).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Скопировать путь {rows[0].имя}' }));
  expect(await screen.findByText('Скопируйте путь вручную: {rows[0].имя}')).toBeVisible();
  expect(copyTextToClipboard).toHaveBeenCalledWith('{rows[0].имя}');
  for (const root of ['', 'bad.name', ' bad ']) {
    view.rerender(<HttpTestResponseViewer result={{ ...sample, body }} responseVariable={root} />);
    expect(screen.queryAllByRole('button', { name: /^Скопировать путь/ })).toHaveLength(0);
  }
});

it('раскрывает большие массивы порциями, новый результат начинает с первой страницы', () => {
  const data = { ...sample, body: { items: Array.from({ length: 32 }, (_, id) => id) } };
  const view = render(<HttpTestResponseViewer result={data} responseVariable="response" />);
  const last = 'Скопировать путь {response.items[31]}';
  expect(screen.queryByRole('button', { name: last })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Показать ещё 12' }));
  expect(screen.getByRole('button', { name: last })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Свернуть items' }));
  expect(screen.queryByRole('button', { name: last })).toBeNull();
  view.rerender(<HttpTestResponseViewer result={{ ...data, capturedAt: '2026-12-03T08:14:20Z' }} responseVariable="response" />);
  expect(screen.getByRole('button', { name: 'Показать ещё 12' })).toBeVisible();
});

it('выводит разметку как текст, различает пустое тело и JSON null и поддерживает корневой скаляр', () => {
  const literal = '<img src=x onerror=alert(1)>';
  const view = render(<HttpTestResponseViewer result={{ ...sample, status: 404, format: 'text', body: literal }} responseVariable="response" />);
  expect(screen.getByText(literal)).toBeVisible();
  expect(screen.getByText('HTTP 404')).toBeVisible();
  expect(view.container.querySelector('img')).toBeNull();
  expect(screen.getByRole('button', { name: 'Скопировать путь {response}' })).toBeVisible();
  view.rerender(<HttpTestResponseViewer result={{ ...sample, format: 'text', body: '' }} responseVariable="" />);
  expect(screen.getByText('Ответ без тела')).toBeVisible();
  view.rerender(<HttpTestResponseViewer result={{ ...sample, body: null }} responseVariable="response" />);
  expect(screen.getByText('null')).toBeVisible();
  view.rerender(<HttpTestResponseViewer result={{ ...sample, body: { message: literal } }} responseVariable="response" />);
  expect(screen.getByText(JSON.stringify(literal))).toBeVisible();
  expect(view.container.querySelector('img')).toBeNull();
});
