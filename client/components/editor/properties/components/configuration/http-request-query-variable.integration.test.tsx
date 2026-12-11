/** @fileoverview Сквозная проверка выбора переменной сценария в query-строках настоящей панели HTTP-ноды. */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Variable } from '@/components/editor/inline-rich/types';
import { openUrlForm } from './http-request-url.test-fixture';

/** Переменные передаются в панель тем же способом, что и при открытии выбранной ноды на холсте. */
const variables: Variable[] = [
  { name: 'recipient.chat_id', nodeId: 'recipient', nodeType: 'user-input' },
  { name: 'message_text', nodeId: 'input', nodeType: 'user-input' },
  { name: 'is_silent', nodeId: 'flag', nodeType: 'conditional' },
];
afterEach(() => { cleanup(); vi.clearAllMocks(); });

/** Проверяет видимость настройки при смене режима без сброса её сохранённого значения. */
it('показывает галочку HTTP-ошибок только в пакетном режиме', () => {
  const form = openUrlForm({ httpRequestIgnoreHttpErrors: true }, false);
  const label = 'Игнорировать HTTP ошибки (4xx, 5xx)';
  const batch = screen.getByRole('checkbox', { name: 'Параллельные запросы по массиву' });
  expect(screen.queryByRole('checkbox', { name: label })).toBeNull();
  fireEvent.click(batch);
  expect(screen.getByRole('checkbox', { name: label })).toBeChecked();
  fireEvent.click(batch);
  expect(screen.queryByRole('checkbox', { name: label })).toBeNull();
  expect(form.data().httpRequestIgnoreHttpErrors).toBe(true);
});

/** Проверяет, что назначения получают простые имена, пригодные для записи. */
it('выбирает имена для ответа, извлечённого значения и HTTP-кода', async () => {
  const form = openUrlForm({ httpRequestUrl: 'https://stock.test/items' }, false, variables);
  for (const [label, name] of [
    ['ответа', 'is_silent'], ['извлечённого значения', 'is_silent'], ['HTTP-кода ответа', 'is_silent'],
  ]) {
    fireEvent.keyDown(screen.getByRole('button', { name: 'Выбрать имя переменной для ' + label }), { key: 'Enter' });
    const option = await screen.findByRole('menuitem', { name: text => text.includes('{' + name + '}') });
    expect(screen.queryByRole('menuitem', { name: /recipient\.chat_id/ })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: /message_text/ })).toBeNull();
    fireEvent.click(option);
  }
  form.reopen();
  expect(form.data().httpRequestResponseVariable).toBe('is_silent');
  expect(form.data().httpRequestResponseExtractTo).toBe('is_silent');
  expect(form.data().httpRequestStatusVariable).toBe('is_silent');
});

/** Проверяет подстановку в разные разделы одной ноды без вызова внешнего API. */
it('вставляет переменные в адрес, заголовок, аутентификацию, тело и путь к ответу', async () => {
  const form = openUrlForm({
    httpRequestUrl: 'https://stock.test/items/',
    httpRequestBody: '{"text":""}',
    httpRequestAuthType: 'bearer',
    httpRequestHeaders: '[{"key":"X-Region","value":"west"}]',
  }, false, variables);
  const body = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Тело запроса' });
  body.setSelectionRange(9, 9);
  fireEvent.blur(body);
  await chooseVariable('тела запроса', 'message_text');
  await chooseVariable('URL запроса', 'recipient.chat_id');
  await chooseVariable('X-Region', 'recipient.chat_id');
  await chooseVariable('токена', 'message_text');
  await chooseVariable('JSON-пути', 'recipient.chat_id');
  form.reopen();
  expect(form.url()).toHaveValue('https://stock.test/items/{recipient.chat_id}');
  expect(form.data().httpRequestBody).toBe('{"text":"{message_text}"}');
  expect(JSON.parse(form.data().httpRequestHeaders!)).toEqual({ 'X-Region': '{recipient.chat_id}' });
  expect(form.data().httpRequestAuthBearerToken).toBe('{message_text}');
  expect(form.data().httpRequestResponseJsonPath).toBe('{recipient.chat_id}');
});

/**
 * Нажимает стрелку конкретной строки и выбирает переменную из реального выпадающего меню.
 * @param parameter - Имя query-параметра.
 * @param variable - Точное имя переменной сценария.
 * @param index - Номер вхождения для повторяющихся имён.
 */
async function chooseVariable(parameter: string, variable: string, index = 0) {
  const trigger = screen.getAllByRole('button', { name: 'Выбрать переменную для ' + parameter })[index];
  fireEvent.keyDown(trigger, { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: name => name.includes('{' + variable + '}') }));
}

it('выбирает chat_id и text для sendMessage, сохраняет их и позволяет ввести собственное значение', async () => {
  const form = openUrlForm({ httpRequestUrl: 'https://telegram.test/bot{token}/sendMessage',
    httpCollectionOperation: { collectionId: '4bf74b2c-d704-4094-b932-c85ed90e0ea9', collectionTitle: 'Telegram Bot API',
      method: 'POST', path: '/sendMessage', operationId: 'sendMessage' },
    httpRequestQueryParams: '[{"key":"text","value":"Привет"}]' }, true, variables, [
    { name: 'chat_id', in: 'query', type: 'string', required: false, showInitially: true },
    { name: 'text', in: 'query', type: 'string', required: true },
  ]);
  const chat = () => screen.getByLabelText('Значение chat_id');
  const text = () => screen.getByLabelText('Значение text');
  expect(chat()).toHaveValue('');
  expect(form.pairs()).toEqual([['text', 'Привет']]);
  await chooseVariable('chat_id', 'recipient.chat_id');
  expect(chat()).toHaveValue('{recipient.chat_id}');
  expect(text()).toHaveValue('Привет');
  expect(form.url().value).toContain('chat_id={recipient.chat_id}');
  expect(new URL(form.url().value).searchParams.getAll('chat_id')).toEqual(['{recipient.chat_id}']);
  await chooseVariable('text', 'message_text');
  form.reopen();
  expect(chat()).toHaveValue('{recipient.chat_id}');
  expect(text()).toHaveValue('{message_text}');
  expect(form.pairs()).toEqual([['text', '{message_text}'], ['chat_id', '{recipient.chat_id}']]);
  fireEvent.change(chat(), { target: { value: '@room' } });
  form.reopen();
  expect(chat()).toHaveValue('@room');
  expect(text()).toHaveValue('{message_text}');
  expect(Array.from(new URL(form.url().value).searchParams)).toEqual([['text', '{message_text}'], ['chat_id', '@room']]);
  expect(fetch).not.toHaveBeenCalled();
});

it('включает пропущенное логическое поле выбором переменной и снова отключает его через список значений', async () => {
  const form = openUrlForm({ httpRequestUrl: 'https://stock.test/items' }, true, variables);
  const flag = () => screen.getByRole('combobox', { name: 'Значение silent' });
  expect(flag()).toHaveDisplayValue('Не передавать');
  await chooseVariable('silent', 'is_silent');
  expect(screen.getByRole('textbox', { name: 'Значение silent' })).toHaveValue('{is_silent}');
  expect(form.pairs()).toEqual([['silent', '{is_silent}']]);
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к вводу по типу для silent' }));
  const omit = within(flag()).getByRole<HTMLOptionElement>('option', { name: 'Не передавать' });
  fireEvent.change(flag(), { target: { value: omit.value } });
  form.reopen();
  expect(flag()).toHaveDisplayValue('Не передавать');
  expect(form.pairs()).toEqual([]);
  expect(form.url()).toHaveValue('https://stock.test/items');
  expect(fetch).not.toHaveBeenCalled();
});

it('при одинаковых именах меняет только ту строку, стрелку которой открыл пользователь', async () => {
  const form = openUrlForm({ httpRequestUrl: 'https://stock.test/items?tag=first&tag=second' }, false, variables);
  await chooseVariable('tag', 'message_text', 1);
  form.reopen();
  expect(form.pairs()).toEqual([['tag', 'first'], ['tag', '{message_text}']]);
  expect(new URL(form.url().value).searchParams.getAll('tag')).toEqual(['first', '{message_text}']);
  expect(fetch).not.toHaveBeenCalled();
});
