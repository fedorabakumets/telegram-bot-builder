/** @fileoverview Проверка подключения юзербота через настоящие форму и модель проекта с тестовым API. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AddUserbot } from './AddUserbot';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: api }));
const path = '/api/projects/9/telegram-accounts';
const phone = '+12025550142';
const app = { apiId: '12345', apiHash: 'a'.repeat(32) };

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  api.mockReset();
});

/**
 * Настраивает имитацию создания карточки и последовательности ответов Telegram.
 * @param stages - Этапы авторизации, отложенные ответы или ошибки по порядку запросов
 * @returns Функции открытия окна, получения отправленных данных и подтверждения успеха
 */
function setup(...stages: (string | Error | Promise<string>)[]) {
  const onConnected = vi.fn();
  const account = { id: 42, botIds: [], status: 'disconnected', name: 'Тест' };
  let created = false;
  api.mockImplementation(async (method: string, url: string) => {
    if (method === 'GET' && url === path) return { canManage: true, accounts: created ? [account] : [] };
    if (method !== 'POST') throw new Error('Неожиданный запрос');
    if (url === path) {
      created = true;
      return account;
    }
    const stage = await stages.shift();
    if (!stage || stage instanceof Error) throw stage ?? new Error('Лишняя отправка');
    if (stage === 'done') account.status = 'connected';
    return { ok: true, stage };
  });
  /** Открывает форму с новым кэшем, как при перезагрузке вкладки. */
  const open = () => render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } })}>
      <AddUserbot projectId={9} actorId={17} onConnected={onConnected} onCancel={vi.fn()} />
    </QueryClientProvider>,
  );
  /** Пропускает чтения списка, оставляя только адреса и тела отправленных запросов. */
  const posts = () => api.mock.calls.filter(([method]) => method === 'POST').map(([, url, body]) => [url, body]);
  return { onConnected, open, posts };
}

/**
 * Заполняет поле и отправляет соответствующий шаг формы.
 * @param label - Подпись текущего поля
 * @param value - Вымышленное значение
 */
async function submit(label: string, value: string) {
  const input = await screen.findByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.submit(input.closest('form')!);
}

/** Заполняет реквизиты приложения в форме подключения. */
async function fillApplication() {
  fireEvent.change(await screen.findByLabelText('API ID'), { target: { value: app.apiId } });
  fireEvent.change(screen.getByLabelText('API Hash'), { target: { value: app.apiHash } });
}

it('создаёт одну карточку при отправке, продолжает вход после закрытия и проходит 2FA', async () => {
  const { open, posts, onConnected } = setup('code', 'password', 'done');
  const first = open();
  await fillApplication();
  expect(posts()).toHaveLength(0);
  await submit('Номер телефона', phone);
  await screen.findByLabelText('Код из Telegram');
  expect(JSON.stringify(sessionStorage)).not.toContain(app.apiHash);
  expect(JSON.stringify(sessionStorage)).not.toContain(phone);
  first.unmount();
  open();
  await submit('Код из Telegram', '12345');
  expect(onConnected).not.toHaveBeenCalled();
  await submit('Пароль двухэтапной проверки', 'тестовый пароль');
  await waitFor(() => expect(onConnected).toHaveBeenCalledWith(42));
  expect(posts()).toEqual([
    [path, { name: expect.any(String) }],
    [path + '/42/auth/send-code', { ...app, phone }],
    [path + '/42/auth/sign-in', { code: '12345' }],
    [path + '/42/auth/sign-in-2fa', { password: 'тестовый пароль' }],
  ]);
});

/** Сохранённая неподтверждённая сессия не должна мешать входу с другого аккаунта. */
it('позволяет оставить сессию на проверке и начать другой вход без лишних запросов', async () => {
  const { open, posts, onConnected } = setup('pending');
  open();
  await screen.findByLabelText('Способ подключения');
  fireEvent.change(screen.getByLabelText('Способ подключения'), { target: { value: 'string-session' } });
  await fillApplication();
  await submit('Строка сессии', 'тестовая строка');
  fireEvent.click(await screen.findByRole('button', { name: 'Подключить другой аккаунт' }));
  expect(screen.getByLabelText('Номер телефона')).toHaveValue('');
  expect(screen.getByLabelText('API Hash')).toHaveValue('');
  expect(posts().map(([url]) => url)).toEqual([path, path + '/42/import']);
  expect(onConnected).not.toHaveBeenCalled();
});

it('не дублирует отправку и отменяет запрос при закрытии окна', async () => {
  let respond!: (stage: string) => void;
  const { open, posts, onConnected } = setup(new Promise<string>(resolve => { respond = resolve; }));
  const view = open();
  await fillApplication();
  await submit('Номер телефона', phone);
  fireEvent.submit(screen.getByLabelText('Номер телефона').closest('form')!);
  await waitFor(() => expect(posts()).toHaveLength(2));
  const sendCode = api.mock.calls.find(([, url]) => url.endsWith('/auth/send-code'))!;
  expect(sendCode[3].signal.aborted).toBe(false);
  view.unmount();
  expect(sendCode[3].signal.aborted).toBe(true);
  respond('done');
  await Promise.all(api.mock.results.map(result => result.value));
  expect(posts()).toHaveLength(2);
  expect(onConnected).not.toHaveBeenCalled();
});

it('после ошибки повторно использует карточку и завершает вход без пароля', async () => {
  const { open, posts, onConnected } = setup(new Error('Ошибка отправки'), 'code', 'done');
  open();
  await fillApplication();
  await submit('Номер телефона', phone);
  await screen.findByText('Ошибка отправки');
  await fillApplication();
  await submit('Номер телефона', phone);
  await submit('Код из Telegram', '54321');
  await waitFor(() => expect(onConnected).toHaveBeenCalledTimes(1));
  expect(posts().map(([url]) => url)).toEqual([
    path, path + '/42/auth/send-code', path + '/42/auth/send-code', path + '/42/auth/sign-in',
  ]);
});
