/** @fileoverview Сквозная проверка синхронизации редактируемого URL и query-параметров в свойствах HTTP-ноды. */
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { capturedUrl, openUrlForm } from './http-request-url.test-fixture';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('после посимвольной правки URL сохраняет подстановку исходной переменной в таблице', () => {
  const form = openUrlForm({ httpRequestUrl: '/items', httpRequestQueryParams: '[{"key":"a","value":"{value}"}]' }, false);
  const field = form.url();
  fireEvent.focus(field);
  for (const suffix of ['&', '&b', '&b=', '&b=2']) {
    fireEvent.change(field, { target: { value: '/items?a={value}' + suffix } });
  }
  fireEvent.blur(field);
  expect(form.data().httpRequestUrl).toBe('/items');
  expect(JSON.parse(form.data().httpRequestQueryParams!)).toEqual([{ key: 'a', value: '{value}' }, { key: 'b', value: '2' }]);
  expect(form.url()).toHaveValue('/items?a={value}&b=2');
});

/**
 * Вводит значение параметра или заголовка в форме редактора.
 * @param name - Техническое имя поля.
 * @param value - Новый текст.
 */
function changeField(name: string, value: string) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Значение ' + name }), { target: { value } });
}

/**
 * Выбирает видимое пользователю логическое значение закреплённого query-параметра.
 * @param label - Подпись в списке значений.
 */
function chooseSilent(label: string) {
  const control = screen.getByRole('combobox', { name: 'Значение silent' });
  const option = within(control).getByRole<HTMLOptionElement>('option', { name: label });
  fireEvent.change(control, { target: { value: option.value } });
}

it('показывает ввод query в поле URL, исключая заголовки, тело, отключённые и удалённые пары', () => {
  const address = 'https://stock.test/items/{item.id}';
  const form = openUrlForm({ httpRequestUrl: address, httpRequestQueryParams: '[{"key":"lang","value":"ru"}]' });
  const text = screen.getByRole('textbox', { name: 'Значение text' });
  expect(text).toBeRequired();
  changeField('text', 'Привет + {user.name}');
  chooseSilent('Нет');
  changeField('X-Region', 'private-region');
  fireEvent.change(screen.getByPlaceholderText('{"key": "{variable}"}'), { target: { value: '{"mode":"body-only"}' } });
  const query = new URL(form.url().value).searchParams;
  expect(Array.from(query)).toHaveLength(3);
  expect(Object.fromEntries(query)).toEqual({ lang: 'ru', text: 'Привет + {user.name}', silent: 'false' });
  expect(form.url().value).toContain('{item.id}');
  expect(form.url().value).not.toMatch(/X-Region|private-region|body-only/);
  expect(form.data().httpRequestHeaders).toBe('{"X-Region":"private-region"}');
  expect(form.data().httpRequestBody).toBe('{"mode":"body-only"}');
  chooseSilent('Не передавать');
  fireEvent.click(screen.getByRole('button', { name: 'Удалить lang' }));
  expect(Array.from(new URL(form.url().value).searchParams)).toEqual([['text', 'Привет + {user.name}']]);
  expect(form.data().httpRequestUrl).toBe(address);
  expect(form.pairs()).toEqual([['text', 'Привет + {user.name}']]);
  form.reopen();
  expect(screen.getByRole('combobox', { name: 'Значение silent' })).toHaveDisplayValue('Не передавать');
  expect(new URL(form.url().value).searchParams.getAll('text')).toEqual(['Привет + {user.name}']);
  expect(fetch).not.toHaveBeenCalled();
});

it('после вставки адреса и последующей правки открывает строки из URL и сохраняет канонические данные', () => {
  const base = 'https://stock.test/items/{item.id}';
  const form = openUrlForm({ httpRequestUrl: base, httpRequestQueryParams: '[{"key":"outdated","value":"1"}]' });
  const url = form.url();
  const pasted = base + '?text={customer}&note=A%2BB+C&blank=#details';
  fireEvent.focus(url);
  fireEvent.paste(url, { clipboardData: { getData: () => pasted } });
  fireEvent.input(url, { target: { value: pasted }, inputType: 'insertFromPaste' });
  expect(screen.queryByRole('textbox', { name: 'Значение outdated' })).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Значение text' })).toHaveValue('{customer}');
  expect(screen.getByRole('textbox', { name: 'Значение note' })).toHaveValue('A+B C');
  expect(form.pairs()).toEqual([['text', '{customer}'], ['note', 'A+B C'], ['blank', '']]);
  fireEvent.change(url, { target: { value: base + '?note=0#details' } });
  fireEvent.blur(url);
  const required = screen.getByRole('textbox', { name: 'Значение text' });
  expect(required).toBeRequired();
  expect(required).toHaveValue('');
  expect(form.pairs()).toEqual([['note', '0']]);
  form.reopen();
  expect(form.url()).toHaveValue(base + '?note=0#details');
  expect(screen.getByRole('textbox', { name: 'Значение note' })).toHaveValue('0');
  expect(fetch).not.toHaveBeenCalled();
});

it('показывает параметры старой ноды, целиком сохранённые в URL, и сохраняет их один раз после редактирования', () => {
  const base = 'https://old.test/items';
  const form = openUrlForm({ httpRequestUrl: base + '?city=Kyiv&tag={city}#part' }, false);
  expect(screen.getByRole('textbox', { name: 'Значение city' })).toHaveValue('Kyiv');
  expect(screen.getByRole('textbox', { name: 'Значение tag' })).toHaveValue('{city}');
  changeField('city', 'Одесса');
  form.reopen();
  expect(form.pairs()).toEqual([['city', 'Одесса'], ['tag', '{city}']]);
  expect(new URL(form.url().value).hash).toBe('#part');
  expect(Array.from(new URL(form.url().value).searchParams)).toEqual([['city', 'Одесса'], ['tag', '{city}']]);
  expect(fetch).not.toHaveBeenCalled();
});

it('включает ранее пропущенный параметр при ручном вводе в URL, сохраняя единственную строку', () => {
  const base = 'https://stock.test/items';
  const form = openUrlForm({ httpRequestUrl: base, httpRequestOmittedParameters: [
    { in: 'query', name: 'silent' }, { in: 'header', name: 'X-Region' },
  ] });
  fireEvent.change(form.url(), { target: { value: base + '?silent=true' } });
  expect(screen.getByRole('combobox', { name: 'Значение silent' })).toHaveDisplayValue('Да');
  expect(form.pairs()).toEqual([['silent', 'true']]);
  expect(form.data().httpRequestOmittedParameters).toMatchObject([{ in: 'header', name: 'X-Region' }]);
  chooseSilent('Не передавать');
  form.reopen();
  expect(form.url()).toHaveValue(base);
  expect(form.pairs()).toEqual([]);
  expect(screen.getByRole('combobox', { name: 'Значение silent' })).toHaveDisplayValue('Не передавать');
});

it('сохраняет намеренные повторы в разных источниках и не создаёт лишние при правке строки', () => {
  const form = openUrlForm({ httpRequestMethod: 'GET', httpRequestUrl: 'https://old.test/items?mode=old&tag=a&tag=b',
    httpRequestQueryParams: '[{"key":"mode","value":"new"}]' }, false);
  const modes = screen.getAllByRole('textbox', { name: 'Значение mode' });
  expect(modes.map(input => (input as HTMLInputElement).value)).toEqual(['old', 'new']);
  fireEvent.change(modes[1], { target: { value: 'compact' } });
  form.reopen();
  const entries = [['mode', 'old'], ['tag', 'a'], ['tag', 'b'], ['mode', 'compact']];
  expect(Array.from(new URL(form.url().value).searchParams)).toEqual(entries);
  expect(form.pairs()).toEqual(entries);
  expect(Array.from(new URL(capturedUrl(form.data())).searchParams)).toEqual(entries);
  expect(fetch).not.toHaveBeenCalled();
}, 30_000);

it('оставляет фокус и незаконченные разделители в строке адреса при посимвольном вводе', () => {
  const base = 'https://stock.test/items';
  const form = openUrlForm({ httpRequestUrl: base }, false);
  const url = form.url();
  act(() => url.focus());
  for (const suffix of ['?', '?q', '?q=', '?q=1', '?q=1&']) {
    fireEvent.change(url, { target: { value: base + suffix } });
    expect(url).toHaveFocus();
    expect(url).toHaveValue(base + suffix);
  }
  expect(screen.getByRole('textbox', { name: 'Значение q' })).toHaveValue('1');
  fireEvent.change(url, { target: { value: base + '?q=1&limit=2' } });
  expect(screen.getByRole('textbox', { name: 'Значение limit' })).toHaveValue('2');
  expect(form.pairs()).toEqual([['q', '1'], ['limit', '2']]);
  expect(fetch).not.toHaveBeenCalled();
});

it('заменяет query прежней ноды при импорте cURL, сохраняя исходные повторы и фрагмент команды', () => {
  const form = openUrlForm({ httpRequestUrl: 'https://old.test', httpRequestQueryParams: '[{"key":"old","value":"1"}]' }, false);
  const address = 'https://api.test/path/%7Bid%7D?tag=a&tag=b#frag';
  fireEvent.click(screen.getByRole('button', { name: 'Import cURL' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Импорт cURL команды' }));
  fireEvent.change(dialog.getByRole('textbox'), { target: { value: "curl '" + address + "'" } });
  fireEvent.click(dialog.getByRole('button', { name: 'Импортировать' }));
  expect(form.url()).toHaveValue(address);
  expect(screen.queryByRole('textbox', { name: 'Значение old' })).toBeNull();
  expect(screen.getAllByRole<HTMLInputElement>('textbox', { name: 'Значение tag' }).map(input => input.value)).toEqual(['a', 'b']);
  expect(form.pairs()).toEqual([['tag', 'a'], ['tag', 'b']]);
  expect(fetch).not.toHaveBeenCalled();
});
