/** @fileoverview Управление сохранением token с клавиатуры через первое действие в меню параметра. */
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { openUrlForm } from './http-request-url.test-fixture';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

/** Находит актуальную секцию после повторного открытия панели. */
const path = () => within(screen.getByRole('region', { name: 'Параметры пути' }));
/** Возвращает стрелку, общую для выбора источника и назначения. */
const trigger = () => path().getByRole('button', { name: 'Выбрать переменную для token' });
/** Возвращает исходный токен, введённый или восстановленный из адреса. */
const source = () => path().getByRole<HTMLInputElement>('textbox', { name: 'token' });
/** Возвращает имя переменной, куда пользователь сохраняет источник. */
const destination = () => path().getByRole('textbox', { name: 'Имя переменной' });

/**
 * Находит главное действие и открывает редактор с клавиатуры, сохраняя обычный порядок фокуса.
 * @param current - Ожидаемое текущее имя назначения, если оно уже задано.
 */
async function openDestination(current = '') {
  expect(path().getAllByRole('button')).toEqual([trigger()]);
  fireEvent.keyDown(trigger(), { key: 'Enter' });
  const menu = within(await screen.findByRole('menu'));
  const first = menu.getAllByRole('menuitem')[0];
  expect(first).toHaveAccessibleName(current ? 'Изменить переменную' : 'Сохранить в переменную');
  if (current) expect(within(first).getByText('{' + current + '}')).toBeVisible();
  await waitFor(() => expect(first).toHaveFocus());
  fireEvent.keyDown(first, { key: 'Enter' });
  await waitFor(() => expect(destination()).toHaveFocus());
}

it('открывает сохранение первым пунктом по Enter и возвращает фокус в источник после отмены', async () => {
  const form = openUrlForm({ httpRequestUrl: 'https://telegram.test/bot{token}/getMe?q=1' }, false, [
    { name: 'result_code', nodeId: 'response', nodeType: 'user-input' },
  ]);
  expect(path().getAllByRole('button')).toEqual([trigger()]);
  fireEvent.change(source(), { target: { value: '{res' } });
  const url = form.url().value;
  await openDestination();
  expect(source()).toHaveValue('{res');
  fireEvent.change(destination(), { target: { value: 'draft_token' } });
  fireEvent.keyDown(destination(), { key: 'Escape' });
  await waitFor(() => expect(source()).toHaveFocus());
  expect(source()).toHaveValue('{res');
  expect(form.url()).toHaveValue(url);
  expect(form.data().httpRequestPathTokenVariable ?? '').toBe('');
  expect(path().getAllByRole('button')).toEqual([trigger()]);
  expect(fetch).not.toHaveBeenCalled();
});

it('подтверждает Enter и показывает сохранённое имя в первом пункте после открытия старой коллекции', async () => {
  const address = 'https://telegram.test/bot000:DEMO/getMe';
  const form = openUrlForm({ httpRequestUrl: address, httpCollectionOperation: {
    collectionId: '4bf74b2c-d704-4094-b932-c85ed90e0ea9', collectionTitle: 'Telegram', method: 'GET', path: '/bot{token}/getMe',
  } });
  expect(source()).toHaveValue('000:DEMO');
  expect(form.data().httpRequestPathTemplate).toBeUndefined();
  await openDestination();
  fireEvent.change(destination(), { target: { value: 'first_token' } });
  fireEvent.keyDown(destination(), { key: 'Enter' });
  expect(form.data().httpRequestPathTokenVariable).toBe('first_token');
  await waitFor(() => expect(source()).toHaveFocus());
  expect(form.url()).toHaveValue(address);
  expect(source()).toHaveValue('000:DEMO');
  form.reopen();
  await openDestination('first_token');
  expect(destination()).toHaveValue('first_token');
  fireEvent.change(destination(), { target: { value: 'next_token' } });
  fireEvent.click(path().getByRole('button', { name: 'Сохранить' }));
  form.reopen();
  expect(form.data().httpRequestPathTokenVariable).toBe('next_token');
  expect(path().getAllByRole('button')).toEqual([trigger()]);
  expect(source()).toHaveValue('000:DEMO');
  expect(form.url()).toHaveValue(address);
  await openDestination('next_token');
  expect(fetch).not.toHaveBeenCalled();
});
