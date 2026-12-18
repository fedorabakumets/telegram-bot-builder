/** @fileoverview Проверка импорта в окне добавления юзербота без подключения к Telegram. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountLiveSession } from './account-live-session';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
const url = '/api/projects/9/telegram-accounts/4';
const scope = 'test-owner:9';
const sample = { apiId: '12345', apiHash: 'a'.repeat(32), sessionString: 'test-session' };
afterEach(() => {
  cleanup();
  request.mockReset();
  sessionStorage.clear();
});

/** Заполняет форму вымышленными значениями и отправляет строку сессии. */
function submitSession() {
  fireEvent.change(screen.getByLabelText('Способ подключения'), { target: { value: 'string-session' } });
  fireEvent.change(screen.getByLabelText('API ID'), { target: { value: sample.apiId } });
  fireEvent.change(screen.getByLabelText('API Hash'), { target: { value: sample.apiHash } });
  const field = screen.getByLabelText('Строка сессии');
  fireEvent.change(field, { target: { value: sample.sessionString } });
  fireEvent.submit(field.closest('form')!);
}

it('создаёт карточку только при импорте строки сессии', async () => {
  const prepareUrl = vi.fn().mockResolvedValue(url);
  const onSaved = vi.fn();
  request.mockResolvedValueOnce({ stage: 'done' });
  render(<AccountLiveSession compactImport stageScope={scope} url="" prepareUrl={prepareUrl} onSaved={onSaved} />);
  expect(prepareUrl).not.toHaveBeenCalled();
  submitSession();
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(true));
  expect(prepareUrl).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0].slice(0, 3)).toEqual(['POST', url + '/import', { kind: 'string-session', ...sample }]);
  expect(JSON.stringify(sessionStorage)).not.toContain(sample.sessionString);
});

it('повторно проверяет сохранённую сессию без нового импорта', async () => {
  const onSaved = vi.fn();
  const prepareUrl = vi.fn().mockResolvedValue(url);
  request.mockResolvedValueOnce({ stage: 'pending' }).mockResolvedValueOnce({ stage: 'done' });
  const view = render(<AccountLiveSession compactImport stageScope={scope} url="" prepareUrl={prepareUrl} onSaved={onSaved} />);
  submitSession();
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(false));
  view.rerender(<AccountLiveSession compactImport stageScope={scope} url={url} prepareUrl={prepareUrl}
    pendingVerification onSaved={onSaved} />);
  expect(screen.queryByLabelText('API Hash')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Повторить проверку' }));
  await waitFor(() => expect(onSaved).toHaveBeenLastCalledWith(true));
  expect(request.mock.calls.map(call => call[1])).toEqual([url + '/import', url + '/auth/verify']);
});

it('не отправляет данные после закрытия во время создания карточки', async () => {
  let resolve!: (value: string) => void;
  const created = new Promise<string>(done => { resolve = done; });
  const onSaved = vi.fn();
  const prepareUrl = vi.fn(() => created);
  const view = render(<AccountLiveSession compactImport stageScope={scope} url="" prepareUrl={prepareUrl} onSaved={onSaved} />);
  submitSession();
  await waitFor(() => expect(prepareUrl).toHaveBeenCalledTimes(1));
  view.unmount();
  await act(async () => { resolve(url); await created; });
  expect(request).not.toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
});

it('игнорирует ответ импорта после закрытия окна', async () => {
  let resolve!: () => void;
  const completed = new Promise<void>(done => { resolve = done; });
  request.mockReturnValueOnce(completed.then(() => ({ stage: 'done' })));
  const onSaved = vi.fn();
  const view = render(<AccountLiveSession compactImport stageScope={scope} url="" prepareUrl={async () => url} onSaved={onSaved} />);
  submitSession();
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  view.unmount();
  expect(request.mock.calls[0][3].signal.aborted).toBe(true);
  await act(async () => { resolve(); await completed; });
  expect(onSaved).not.toHaveBeenCalled();
});

/** Файл каталога с путём выбора папки. */
function folderFile(relativePath: string, content: string) {
  const file = new File([content], relativePath.split('/').pop() ?? relativePath);
  Object.defineProperty(file, 'webkitRelativePath', { value: relativePath });
  return file;
}

it('импортирует папку tdata без API ID', async () => {
  const prepareUrl = vi.fn().mockResolvedValue(url);
  const onSaved = vi.fn();
  const passcode = 'local-desktop-pass';
  request.mockResolvedValueOnce({ stage: 'done' });
  render(<AccountLiveSession compactImport stageScope={scope} url="" prepareUrl={prepareUrl} onSaved={onSaved} />);
  const options = [...screen.getByLabelText('Способ подключения').querySelectorAll('option')].map(item => item.getAttribute('value'));
  expect(options).toEqual(['phone', 'string-session', 'session', 'session-json', 'tdata']);
  expect(screen.getByRole('option', { name: 'Telegram Desktop (tdata)' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Способ подключения'), { target: { value: 'tdata' } });
  expect(screen.queryByLabelText('API ID')).toBeNull();
  expect(screen.queryByLabelText('API Hash')).toBeNull();
  const folder = screen.getByLabelText('Папка tdata');
  expect(folder).toHaveAttribute('webkitdirectory');
  expect(folder).toHaveAttribute('directory');
  expect(folder).toHaveAttribute('multiple');
  const files = [folderFile('tdata/key_datas', 'k'), folderFile('tdata/0123456789ABCDEF', 's')];
  Object.defineProperty(folder, 'files', { configurable: true, value: files });
  fireEvent.change(screen.getByLabelText('Локальный пароль'), { target: { value: passcode } });
  fireEvent.submit(folder.closest('form')!);
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(true));
  expect(request.mock.calls[0].slice(0, 3)).toEqual(['POST', url + '/import', {
    kind: 'tdata',
    passcode,
    files: [
      { name: 'key_datas', fileBase64: btoa('k') },
      { name: '0123456789abcdef', fileBase64: btoa('s') },
    ],
  }]);
  expect(JSON.stringify(sessionStorage)).not.toContain(passcode);
  expect(JSON.stringify(sessionStorage)).not.toContain(btoa('k'));
});
