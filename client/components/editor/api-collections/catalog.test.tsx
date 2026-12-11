/** @fileoverview Проверка изоляции открытого каталога при переключении проекта с незавершённым запросом. */
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { ApiCollectionsCatalog } from './catalog';

/** Навигационный тест использует только выход из импорта. */
vi.mock('./import-panel', () => ({ ApiCollectionImport: ({ onCancel }: { /** Вернуться к месту входа. */ onCancel: () => void }) =>
  <button onClick={onCancel}>Отмена</button> }));

it('отмена прямой загрузки из палитры закрывает диалог', () => {
  const cache = new QueryClient();
  const onOpenChange = vi.fn();
  const view = render(<QueryClientProvider client={cache}>
    <ApiCollectionsCatalog open initialScreen="import" projectId={31} onOpenChange={onOpenChange} />
  </QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  view.unmount();
  cache.clear();
});

it('отменяет чтение деталей прежнего проекта и показывает отказ вместо его коллекций', async () => {
  const firstUrl = '/api/projects/31/api-collections';
  const nextUrl = '/api/projects/32/api-collections';
  const metadata = { id: 'my-collection', title: 'Первый склад', apiVersion: '1', openapiVersion: '3.1.0', operationCount: 1 };
  let detailSignal: AbortSignal | null | undefined;
  const fetchRequest = vi.mocked(fetch);
  fetchRequest.mockImplementation(async (resource, options) => {
    if (resource === firstUrl) return Response.json({ items: [metadata] });
    if (resource === nextUrl) return Response.json({}, { status: 403 });
    if (resource === firstUrl + '/' + metadata.id) {
      detailSignal = options?.signal;
      return new Promise<Response>((_, reject) => {
        options?.signal?.addEventListener('abort', () => reject(new DOMException('Отменено', 'AbortError')), { once: true });
      });
    }
    throw new Error('Неожиданный адрес тестового ресурса');
  });
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  /** Строит тот же диалог с новым контекстом проекта. */
  const dialog = (projectId: number) => (
    <QueryClientProvider client={cache}>
      <ApiCollectionsCatalog open projectId={projectId} onOpenChange={vi.fn()} />
    </QueryClientProvider>
  );
  const { rerender } = render(dialog(31));
  fireEvent.click(await screen.findByRole('button', { name: /Первый склад/ }));
  await waitFor(() => expect(detailSignal).toBeTruthy());
  rerender(dialog(32));
  expect(detailSignal?.aborted).toBe(true);
  expect(screen.queryByText('Первый склад')).not.toBeInTheDocument();
  expect(await screen.findByRole('alert')).toHaveTextContent('Нет доступа');
  expect(screen.queryByText('Коллекций пока нет')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Загрузить OpenAPI' })).not.toBeInTheDocument();
  fetchRequest.mockReset();
});
