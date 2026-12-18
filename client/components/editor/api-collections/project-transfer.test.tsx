/** @fileoverview Проверка переноса актуального черновика и коллекций через действия редактора. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CodePanel } from '../code/panel/CodePanel';
import { useSidebarImportHandler } from '../sidebar/hooks/use-sidebar-import-handler';
import { exportProjectJson } from './project-transfer';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
const scenario = {
  version: 2, activeSheetId: 'draft',
  sheets: [{ id: 'first', name: 'Основной', nodes: [] }, { id: 'draft', name: 'Локальная правка', nodes: [] }],
};
const portableSpec = { openapi: '3.1.0', info: { title: 'Склад', version: '2' }, paths: {} };

/** Экспорт переносит актуальные настройки в сценарий и удаляет сброшенные значения из черновика. */
it.each([false, true])('обновляет настройки встроенных операций без копирования документа (оболочка %s)', async wrapped => {
  const builtinApiSettings = [{ collectionId: 'telegram', method: 'POST', path: '/getUpdates', fields: [{ in: 'query', name: 'offset' }] }];
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ apiCollections: [], builtinApiSettings }))
    .mockResolvedValueOnce(Response.json({ apiCollections: [], builtinApiSettings: [] }));
  const original = wrapped ? { name: 'Проект', data: scenario } : scenario;
  const json = await exportProjectJson(JSON.stringify(original), 14);
  const exported = JSON.parse(json);
  expect(exported.data ?? exported).toEqual({ ...scenario, builtinApiSettings });
  expect(JSON.parse(await exportProjectJson(json, 14))).toEqual(original);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

/**
 * Нажимает «Копировать» во вкладке экспорта с локальным черновиком JSON.
 * @param json - Полный текст открытого в редакторе документа.
 * @returns Буфер обмена и кэш для проверки штатного импорта.
 */
function copyDraft(json: string) {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText } } }));
  const queryClient = new QueryClient();
  render(<QueryClientProvider client={queryClient}>
    <CodePanel botDataArray={[{ nodes: [] }]} projectIds={[14]} projectName="Исходник"
      selectedFormat="json" editedContent={json} displayContent='{"nodes":[]}' />
  </QueryClientProvider>);
  fireEvent.click(screen.getByTestId('button-copy-code'));
  return { writeText, queryClient };
}

it.each([false, true])('переносит оба листа и свежие коллекции через штатный импорт (оболочка %s)', async (wrapped) => {
  const request = vi.mocked(fetch);
  request.mockResolvedValueOnce(Response.json({ apiCollections: [portableSpec] }))
    .mockResolvedValueOnce(Response.json({ id: 15, name: 'Копия', data: scenario }, { status: 201 }));
  const draft = { ...scenario, apiCollections: [{ устарело: true }] };
  const { writeText, queryClient } = copyDraft(JSON.stringify(wrapped ? { name: 'Копия', data: draft } : draft));
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledWith('/api/projects/14/api-collections/export', expect.objectContaining({ method: 'GET' }));
  const text = writeText.mock.calls[0][0];
  const onProjectSelect = vi.fn();
  const { result } = renderHook(() => useSidebarImportHandler({
    queryClient, toast, importState: { jsonText: text, pythonText: '' }, onProjectSelect,
    closeImportDialog: vi.fn(), clearImport: vi.fn(), setImportError: vi.fn(),
  }));
  act(() => result.current.handleImportProject());
  await waitFor(() => expect(onProjectSelect).toHaveBeenCalledWith(15));
  const creation = request.mock.calls.find(([url]) => url === '/api/projects')?.[1];
  expect(creation?.method).toBe('POST');
  const payload = JSON.parse(String(creation?.body));
  if (wrapped) {
    expect(payload).toMatchObject({ name: 'Копия', apiCollections: [portableSpec] });
    expect(payload.data).toEqual(scenario);
  } else {
    expect(payload.data).toEqual({ ...scenario, apiCollections: [portableSpec] });
    expect(payload).not.toHaveProperty('apiCollections');
  }
  queryClient.clear();
});

it('показывает ошибку чтения коллекций без копирования неполного проекта', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ message: 'Доступ закрыт' }, { status: 403 }));
  const { writeText, queryClient } = copyDraft(JSON.stringify(scenario));
  await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
    variant: 'destructive', description: 'Доступ закрыт',
  })));
  expect(writeText).not.toHaveBeenCalled();
  queryClient.clear();
});
