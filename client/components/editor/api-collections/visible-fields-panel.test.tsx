/** @fileoverview Управление полями операции, сохранение черновика и обновление кэша нод. */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { CollectionDetail, OperationTemplate } from '@shared/api-collections/types';
import { watchCollectionSession } from '@/utils/collection-session-cache';
import { AUTH_ME_QUERY_KEY } from '@/components/editor/header/hooks/use-auth-me-query';
import { CollectionDetailPanel } from './catalog-detail';

const base = '/api/projects/42/api-collections';
const op = { method: 'POST', path: '/sendMessage', operationId: 'sendMessage' };
const collection: CollectionDetail = { id: 'api', title: 'Телеграм', apiVersion: '1', openapiVersion: '3.1.0', operationCount: 2,
  createdAt: '', servers: [], warnings: [], operations: [op, { method: 'GET', path: '/test' }] };
const guide: OperationTemplate = { ...op, servers: [], parameters: [
  { in: 'query', name: 'text', type: 'string', required: true, description: 'Текст сообщения' },
  { in: 'query', name: 'chat_id', type: 'string', required: false, title: 'Получатель', description: 'Чат для отправки' },
  { in: 'header', name: 'X-Region', type: 'string', required: false, showInitially: true },
] };
const url = base + '/api/operation?method=POST&path=%2FsendMessage';
const writeUrl = base + '/api/operation/visible-fields?method=POST&path=%2FsendMessage';
const legacyKey = [base, 'operation-guide-by-title', 'Телеграм', 'POST', '/sendMessage', [url]];
afterEach(() => { cleanup(); vi.mocked(fetch).mockReset(); });

/** Открывает управляемую форму через обычный поиск операций коллекции. */
async function openFields(save: (options?: RequestInit) => Promise<Response>, cache = new QueryClient()) {
  vi.mocked(fetch).mockImplementation(async (resource, options) => {
    if (resource === base + '/api') return Response.json(collection);
    if (resource === url) return Response.json(guide);
    if (resource === writeUrl && options?.method === 'PUT') return save(options);
    throw new Error('Неожиданный ресурс');
  });
  const view = render(<QueryClientProvider client={cache}><CollectionDetailPanel projectId={42} collectionId="api" /></QueryClientProvider>);
  const search = await screen.findByRole('searchbox', { name: 'Поиск операций' });
  fireEvent.change(search, { target: { value: 'sendMessage' } });
  expect(screen.queryByRole('button', { name: /GET \/test/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Настроить поля POST /sendMessage' }));
  const toggle = await screen.findByRole('checkbox', { name: 'Показывать сразу: chat_id (query)' });
  return { toggle, view, cache };
}

it('показывает обязательность и описание, сохраняет один раз и повторяет тот же черновик после ошибки', async () => {
  const cache = new QueryClient();
  cache.setQueryData(legacyKey, guide);
  const updated = { ...guide, parameters: guide.parameters.map(field => ({ ...field, showInitially: field.name === 'chat_id' || undefined })) };
  let finish!: (response: Response) => void;
  const save = vi.fn<(options?: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(Response.json({ message: 'Не удалось сохранить выбор.' }, { status: 503 }))
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const { toggle } = await openFields(save, cache);
  expect(screen.getByText('Обязательно · всегда видно')).toBeVisible();
  expect(screen.getByText('Текст сообщения')).toBeVisible();
  expect(screen.getByText('Чат для отправки')).toBeVisible();
  expect(screen.getByText('Получатель')).toBeVisible();
  expect(screen.queryByRole('checkbox', { name: /: text / })).toBeNull();
  const submit = screen.getByRole('button', { name: 'Сохранить' });
  expect(submit).toBeDisabled();
  const header = screen.getByRole('checkbox', { name: 'Показывать сразу: X-Region (header)' });
  expect(header).toBeChecked();
  fireEvent.click(header);
  fireEvent.click(toggle);
  fireEvent.click(submit);
  await screen.findByRole('alert');
  expect(toggle).toBeChecked();
  expect(header).not.toBeChecked();
  fireEvent.click(submit);
  fireEvent.click(screen.getByRole('button', { name: 'Сохраняем…' }));
  expect(save).toHaveBeenCalledTimes(2);
  for (const [options] of save.mock.calls) expect(JSON.parse(String(options?.body))).toEqual({ fields: [{ in: 'query', name: 'chat_id' }] });
  await act(async () => finish(Response.json(updated)));
  expect(await screen.findByText('Настройка сохранена.')).toBeVisible();
  expect(cache.getQueryData([url])).toEqual(updated);
  expect(cache.getQueryState(legacyKey)?.isInvalidated).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'К операциям' }));
  expect(screen.getByRole('searchbox')).toHaveValue('sendMessage');
  expect(screen.getByRole('button', { name: 'Настроить поля POST /sendMessage' })).toHaveFocus();
});

it.each(['навигация', 'смена сессии'])('отменяет сохранение и игнорирует запоздалый ответ: %s', async mode => {
  const cache = new QueryClient();
  const stop = watchCollectionSession(cache);
  let signal: AbortSignal | undefined;
  let finish!: (response: Response) => void;
  const { toggle, view } = await openFields(options => {
    signal = options?.signal ?? undefined;
    return new Promise(resolve => { finish = resolve; });
  }, cache);
  fireEvent.click(toggle);
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await waitFor(() => expect(signal).toBeTruthy());
  if (mode === 'навигация') view.unmount();
  else act(() => { cache.setQueryData(AUTH_ME_QUERY_KEY, { id: 2 }); });
  expect(signal?.aborted).toBe(true);
  await act(async () => finish(Response.json({ ...guide, operationId: 'устаревший ответ' })));
  expect(cache.getQueryData<OperationTemplate>([url])?.operationId).not.toBe('устаревший ответ');
  stop();
});
