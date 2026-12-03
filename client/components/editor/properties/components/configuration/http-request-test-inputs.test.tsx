/** @fileoverview Проверка временного JSON и выбора подключения по публичному списку ботов проекта. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { HttpRequestTestInputs, parseHttpTestVariables } from './http-request-test-inputs';

/**
 * Открывает форму с черновиком в памяти родительского компонента.
 * @param projectId - Проект для выбора бота.
 * @returns Утилиты тестирования открытого сеанса.
 */
function openInputs(projectId?: number) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const pick = vi.fn();
  /** Обновляет тестовый черновик тем же способом, что и панель проверки. */
  function Session() {
    const [text, setText] = useState('');
    const [bot, setBot] = useState<number>();
    return <HttpRequestTestInputs projectId={projectId} variablesText={text} botTokenId={bot} onVariablesTextChange={setText}
      onBotTokenIdChange={value => { pick(value); setBot(value); }} />;
  }
  return { ...render(<QueryClientProvider client={cache}><Session /></QueryClientProvider>), pick };
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('показывает публичные подписи, ничего не выбирает автоматически и передаёт только числовой ID', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json([{ id: 21, name: 'Склад', botUsername: 'stock_bot', token: 'SAMPLE_PRIVATE' }]));
  const view = openInputs(5);
  const option = await screen.findByRole('option', { name: 'Склад (@stock_bot)' });
  expect(option).toHaveValue('21');
  const select = screen.getByRole('combobox', { name: 'Подключение бота' });
  expect(select).toHaveValue('');
  expect(view.pick).not.toHaveBeenCalled();
  expect(document.body).not.toHaveTextContent('SAMPLE_PRIVATE');
  fireEvent.change(select, { target: { value: '21' } });
  expect(view.pick).toHaveBeenLastCalledWith(21);
  fireEvent.change(select, { target: { value: '' } });
  expect(view.pick).toHaveBeenLastCalledWith(undefined);
  expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual(['/api/projects/5/tokens']);
});

it('связывает ошибку с полем, сохраняет вложенные JSON-типы и сбрасывает временный ввод при закрытии', () => {
  const persisted = vi.spyOn(Storage.prototype, 'setItem');
  const first = openInputs();
  const field = screen.getByRole('textbox', { name: 'Тестовые переменные (JSON)' });
  fireEvent.change(field, { target: { value: '{"sample":"EXAMPLE_NOT_FOR_ERROR"' } });
  expect(field).toHaveAttribute('aria-invalid', 'true');
  expect(field).toHaveAccessibleDescription(/синтаксис JSON/);
  expect(screen.getByRole('alert')).not.toHaveTextContent('EXAMPLE_NOT_FOR_ERROR');
  const text = '{"payload":{"active":false,"values":[1,2,null]},"empty":""}';
  fireEvent.change(field, { target: { value: text } });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(parseHttpTestVariables(text)).toEqual({ variables: { payload: { active: false, values: [1, 2, null] }, empty: '' } });
  first.unmount();
  openInputs();
  expect(screen.getByRole('textbox', { name: 'Тестовые переменные (JSON)' })).toHaveValue('');
  expect(fetch).not.toHaveBeenCalled();
  expect(persisted).not.toHaveBeenCalled();
  persisted.mockRestore();
});

it('принимает пустой ввод и отклоняет JSON вне словаря и непредставимые числа', () => {
  expect(parseHttpTestVariables('  ')).toEqual({ variables: {} });
  for (const text of ['null', '"text"', '[]', '1', 'true', '{"x":1e500}']) {
    expect(parseHttpTestVariables(text).error).toBeTruthy();
  }
});

it('ошибка чтения списка ботов не мешает редактировать переменные ручного запроса', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 403 }));
  openInputs(7);
  await waitFor(() => expect(screen.getByText('Не удалось загрузить подключения проекта.')).toBeVisible());
  expect(screen.getByRole('combobox', { name: 'Подключение бота' })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: 'Тестовые переменные (JSON)' })).toBeEnabled();
});
