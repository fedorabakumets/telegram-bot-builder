/** @fileoverview Проверка гонок выбора файла, повторного подтверждения и смены проекта. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_SPEC_BYTES } from '@shared/api-collections/types';
import { ApiCollectionImport } from './import-panel';

/** Формирует минимальный документ с указанным названием. */
function documentBytes(title: string): ArrayBuffer {
  const json = JSON.stringify({
    openapi: '3.1.0', info: { title, version: '1' },
    paths: { '/ping': { get: { responses: { '200': { description: 'Готово' } } } } },
  });
  return new TextEncoder().encode(json).buffer as ArrayBuffer;
}

/** Даёт тесту управлять порядком завершения чтения выбранных файлов. */
function choose(read: () => Promise<ArrayBuffer>, size?: number) {
  const file = new File([], 'schema.json', { type: 'application/json' });
  Object.defineProperty(file, 'arrayBuffer', { value: read });
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
  fireEvent.change(screen.getByLabelText('Файл OpenAPI JSON'), { target: { files: [file] } });
  return file;
}

/** Возвращает текущее действие подтверждения. */
function submit() {
  return screen.getByRole('button', { name: 'Добавить коллекцию' });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Локальный предпросмотр коллекции', () => {
  it('показывает последний файл и сбрасывает предпросмотр при смене проекта', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const props = { onSaved: vi.fn(), onCancel: vi.fn() };
    const view = render(<ApiCollectionImport projectId={1} {...props} />);
    let finish!: (data: ArrayBuffer) => void;
    choose(() => new Promise(resolve => { finish = resolve; }));
    choose(async () => documentBytes('Новый'));
    await screen.findByText('Новый');
    await act(async () => finish(documentBytes('Старый')));
    expect(screen.queryByText('Старый')).toBeNull();
    view.rerender(<ApiCollectionImport projectId={2} {...props} />);
    expect(screen.queryByText('Новый')).toBeNull();
    expect(submit()).toBeDisabled();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('отклоняет слишком большой файл до чтения и выявляет неверную кодировку', async () => {
    render(<ApiCollectionImport projectId={1} onSaved={vi.fn()} onCancel={vi.fn()} />);
    const read = vi.fn(async () => documentBytes('Лишний'));
    choose(read, MAX_SPEC_BYTES + 1);
    expect(read).not.toHaveBeenCalled();
    expect(submit()).toBeDisabled();
    choose(async () => new Uint8Array([255]).buffer);
    await screen.findByText(/UTF-8/);
    expect(submit()).toBeDisabled();
  });

  it('повторяет исходный файл после отказа сети и блокирует повтор во время отправки', async () => {
    const onSaved = vi.fn();
    const metadata = { id: 'a', title: 'Склад' };
    let finish!: (response: Response) => void;
    const fetcher = vi.fn().mockRejectedValueOnce(new TypeError())
      .mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
    vi.stubGlobal('fetch', fetcher);
    render(<ApiCollectionImport projectId={12} onSaved={onSaved} onCancel={vi.fn()} />);
    const file = choose(async () => documentBytes('Склад'));
    await screen.findByText('Склад');
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.click(submit());
    await screen.findByRole('alert');
    expect(screen.getByText('Склад')).toBeInTheDocument();
    fireEvent.click(submit());
    const pending = screen.getByRole('button', { name: 'Добавляем…' });
    expect(pending).toBeDisabled();
    fireEvent.click(pending);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenLastCalledWith('/api/projects/12/api-collections',
      expect.objectContaining({ method: 'POST', body: file }));
    await act(async () => finish(Response.json(metadata, { status: 201 })));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(metadata));
  });
});
