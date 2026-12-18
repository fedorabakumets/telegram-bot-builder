/** @fileoverview Проверка сохранения прокси перед входом и импортом сессий без обращения к Telegram. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountLiveSession } from './account-live-session';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: api }));
vi.mock('./telegram-session-upload', () => ({ readTelegramSessionUpload: async () => 'ZmlsZQ==' }));
afterEach(() => { cleanup(); sessionStorage.clear(); vi.resetAllMocks(); });
const url = '/api/projects/9/telegram-accounts/4';

/** У нового аккаунта до отправки формы нет собственного адреса. */
it('выбирает прокси другого аккаунта до создания карточки и отправляет только ключ', async () => {
  const projectPath = '/api/projects/9/telegram-accounts';
  const id = 'account:2:legacy';
  const create = vi.fn().mockResolvedValue(url);
  api.mockResolvedValueOnce({ proxies: [{ id, type: 'http', host: 'proxy.example', port: 80 }] })
    .mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ stage: 'code' });
  render(<AccountLiveSession url="" projectPath={projectPath} prepareUrl={create} onSaved={vi.fn()} />);
  fireEvent.click(screen.getByLabelText('Использовать прокси для входа'));
  fireEvent.click(screen.getByText('Выбрать сохранённый прокси'));
  fireEvent.change(await screen.findByLabelText('Прокси проекта'), { target: { value: id } });
  expect(create).not.toHaveBeenCalled();
  expect(screen.queryByLabelText('Пароль прокси')).toBeNull();
  fireEvent.submit(screen.getByLabelText('Номер телефона').closest('form')!);
  await screen.findByLabelText('Код из Telegram');
  expect(api.mock.calls[0]).toEqual(['GET', projectPath + '/proxy-catalog']);
  expect(api.mock.calls[1].slice(0, 3)).toEqual(['PUT', url + '/proxies/from-catalog', { id }]);
});

/**
 * Заполняет вымышленные реквизиты прокси в форме входа.
 * @param kind - Выбранный способ подключения.
 * @returns Форма для отправки.
 */
function prepare(kind = 'phone') {
  render(<AccountLiveSession url={url} onSaved={vi.fn()} compactImport />);
  fireEvent.change(screen.getByLabelText('Способ подключения'), { target: { value: kind } });
  fireEvent.click(screen.getByLabelText('Использовать прокси для входа'));
  fireEvent.change(screen.getByLabelText('Сервер прокси'), { target: { value: 'proxy.example.org' } });
  fireEvent.change(screen.getByLabelText('Порт прокси'), { target: { value: '1080' } });
  fireEvent.change(screen.getByLabelText('Пароль прокси'), { target: { value: 'test-password' } });
  return screen.getByLabelText('Сервер прокси').closest('form')!;
}

it.each(['session', 'string-session'])('сохраняет прокси отдельно перед импортом %s', async kind => {
  api.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ stage: 'done' });
  fireEvent.submit(prepare(kind));
  await screen.findByText('Аккаунт подключён');
  expect(api.mock.calls.map(([method, path]) => [method, path])).toEqual([
    ['PUT', url + '/proxy'], ['POST', url + '/import'],
  ]);
  expect(api.mock.calls[1][2].kind).toBe(kind);
  expect(JSON.stringify(api.mock.calls[1][2])).not.toContain('test-password');
});

it('дожидается сохранения прокси перед запросом кода', async () => {
  let finish!: (value: unknown) => void;
  api.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ stage: 'code' });
  fireEvent.submit(prepare());
  await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
  expect(api.mock.calls[0]).toEqual(['PUT', url + '/proxy', { proxy: {
    type: 'socks5', host: 'proxy.example.org', port: 1080, username: undefined, password: 'test-password',
  } }, expect.anything()]);
  finish({ ok: true });
  await screen.findByLabelText('Код из Telegram');
  expect(api.mock.calls[1][1]).toBe(url + '/auth/send-code');
  expect(sessionStorage.getItem('test-password')).toBeNull();
  expect(JSON.stringify({ ...sessionStorage })).not.toContain('test-password');
});

it('не отправляет код при отказе сохранения прокси', async () => {
  api.mockRejectedValueOnce(new Error('Прокси недоступен'));
  fireEvent.submit(prepare());
  expect(await screen.findByRole('alert')).toHaveTextContent('Прокси недоступен');
  expect(api).toHaveBeenCalledTimes(1);
});
