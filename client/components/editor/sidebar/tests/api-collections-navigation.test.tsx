/** @fileoverview Проверка навигации из палитры в импорт и управление коллекциями проекта. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiCollectionsEntry } from '../components/api-collections-entry';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('показывает ошибку отдельно от пустого списка и возвращает фокус после прямого импорта и управления', async () => {
  const read = vi.fn().mockResolvedValueOnce(Response.json({}, { status: 503 }))
    .mockImplementation(async () => Response.json({ items: [] }));
  vi.stubGlobal('fetch', read);
  const add = vi.fn();
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={cache}>
    <ApiCollectionsEntry projectId={18} onComponentAdd={add} />
  </QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'API-коллекции' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить данные');
  expect(screen.queryByText('Коллекций пока нет')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(await screen.findByText('Коллекций пока нет')).toBeInTheDocument();
  const upload = screen.getByRole('button', { name: 'Загрузить OpenAPI' });
  fireEvent.click(upload);
  const importDialog = await screen.findByRole('dialog', { name: 'Импорт OpenAPI' });
  expect(within(importDialog).getByLabelText('Файл OpenAPI JSON')).toBeInTheDocument();
  fireEvent.click(within(importDialog).getByRole('button', { name: 'Закрыть' }));
  await waitFor(() => expect(upload).toHaveFocus());
  const manage = screen.getByRole('button', { name: 'Управление' });
  fireEvent.click(manage);
  const listDialog = await screen.findByRole('dialog', { name: 'API-коллекции' });
  expect(await within(listDialog).findByText('Коллекций пока нет')).toBeInTheDocument();
  fireEvent.click(within(listDialog).getByRole('button', { name: 'Закрыть' }));
  await waitFor(() => expect(manage).toHaveFocus());
  expect(add).not.toHaveBeenCalled();
});
