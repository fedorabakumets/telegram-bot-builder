/** @fileoverview Сквозная проверка выбора переменной сценария в поле пути и сохранения в HTTP-ноде. */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { openUrlForm } from './http-request-url.test-fixture';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('выбирает переменные для двух полей пути независимо и позволяет заменить выбор ручным вводом', async () => {
  const form = openUrlForm({ httpRequestUrl: 'https://telegram.test/bot{token}/{method}?lang=ru' }, false, [
    { name: 'token_status.instance.token', nodeId: 'token-lookup', nodeType: 'user-input' },
    { name: 'api_method', nodeId: 'method-lookup', nodeType: 'user-input' },
  ]);
  const fields = () => within(screen.getByRole('region', { name: 'Параметры пути' }));
  const token = () => fields().getByRole('textbox', { name: 'token' });
  const method = () => fields().getByRole('textbox', { name: 'method' });
  fireEvent.change(token(), { target: { value: 'old-token' } });
  fireEvent.change(method(), { target: { value: 'getMe' } });
  fireEvent.keyDown(fields().getByRole('button', { name: 'Выбрать переменную для token' }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: /\{token_status\.instance\.token\}/ }));
  expect(token()).toHaveValue('{token_status.instance.token}');
  expect(method()).toHaveValue('getMe');
  expect(form.url()).toHaveValue('https://telegram.test/bot{token_status.instance.token}/getMe?lang=ru');

  fireEvent.keyDown(fields().getByRole('button', { name: 'Выбрать переменную для method' }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: /\{api_method\}/ }));
  form.reopen();
  expect(token()).toHaveValue('{token_status.instance.token}');
  expect(method()).toHaveValue('{api_method}');
  expect(form.data().httpRequestUrl).toBe('https://telegram.test/bot{token_status.instance.token}/{api_method}?lang=ru');

  fireEvent.change(token(), { target: { value: '001:DEMO' } });
  form.reopen();
  expect(token()).toHaveValue('001:DEMO');
  expect(method()).toHaveValue('{api_method}');
  expect(form.url()).toHaveValue('https://telegram.test/bot001:DEMO/{api_method}?lang=ru');
  expect(form.pairs()).toEqual([['lang', 'ru']]);
  expect(fetch).not.toHaveBeenCalled();
});
