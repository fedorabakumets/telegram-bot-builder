/** @fileoverview Сквозная проверка значений пути HTTP-ноды от полей панели до перехваченного Python-запроса. */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { capturedUrl, openUrlForm } from './http-request-url.test-fixture';

/** Учебный адрес в формате Telegram Bot API, недоступный по сети. */
const telegram = 'https://telegram.test/bot{token}/sendMessage';
afterEach(() => { cleanup(); vi.clearAllMocks(); });

/**
 * Находит видимое поле именно в секции параметров пути, отдельно от query и заголовков.
 * @param name - Техническое имя из фигурных скобок пути.
 * @returns Поле значения параметра.
 */
function pathField(name: string) {
  return within(screen.getByRole('region', { name: 'Параметры пути' })).getByRole('textbox', { name });
}

/**
 * Заполняет значение по метке в обычном редакторе ноды.
 * @param name - Имя параметра пути.
 * @param value - Литерал или переменная конструктора.
 */
function setPath(name: string, value: string) {
  fireEvent.change(pathField(name), { target: { value } });
}

it('показывает token сразу над query, меняет только путь, сохраняет значение и восстанавливает шаблон после очистки', () => {
  const form = openUrlForm({ httpRequestMethod: 'GET', httpRequestUrl: telegram + '?lang=ru#section',
    httpCollectionOperation: { collectionId: '4bf74b2c-d704-4094-b932-c85ed90e0ea9', collectionTitle: 'Telegram Bot API',
      operationId: 'sendMessage', method: 'GET', path: '/sendMessage' },
    httpRequestQueryParams: '[{"key":"text","value":"hello"}]' });
  const region = screen.getByRole('region', { name: 'Параметры пути' });
  const query = screen.getByRole('heading', { name: 'Query параметры' });
  expect(form.url().compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(region.compareDocumentPosition(query) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const between = screen.getAllByRole('heading').filter(heading => heading !== query && !region.contains(heading)
    && Boolean(region.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING)
    && Boolean(heading.compareDocumentPosition(query) & Node.DOCUMENT_POSITION_FOLLOWING));
  expect(between).toHaveLength(0);
  expect(pathField('token')).toHaveValue('');
  setPath('token', '001:DEMO_token');
  fireEvent.change(screen.getByRole('textbox', { name: 'Значение text' }), { target: { value: 'ready' } });
  expect(form.url()).toHaveValue('https://telegram.test/bot001:DEMO_token/sendMessage?lang=ru&text=ready#section');
  expect(form.pairs()).toEqual([['lang', 'ru'], ['text', 'ready']]);
  form.reopen();
  expect(pathField('token')).toHaveValue('001:DEMO_token');
  setPath('token', '');
  expect(form.url()).toHaveValue(telegram + '?lang=ru&text=ready#section');
  form.reopen();
  expect(pathField('token')).toHaveValue('');
  expect(JSON.stringify(form.data())).not.toContain('001:DEMO_token');
});

it('хранит собственный token у каждой карточки при переключении в одной открытой панели', () => {
  const form = openUrlForm({ httpRequestUrl: telegram }, false);
  setPath('token', '001:DEMO_first');
  form.selectNode('next', { httpRequestUrl: telegram });
  expect(pathField('token')).toHaveValue('');
  setPath('token', '002:DEMO_second');
  form.selectNode('existing');
  expect(pathField('token')).toHaveValue('001:DEMO_first');
  expect(form.url().value).not.toContain('DEMO_second');
  form.selectNode('next');
  expect(pathField('token')).toHaveValue('002:DEMO_second');
  expect(form.url().value).not.toContain('DEMO_first');
});

it('редактирует одноимённые параметры пути и query независимо', () => {
  const form = openUrlForm({ httpRequestUrl: telegram + '?token=query-value' }, false);
  setPath('token', '001:path-value');
  fireEvent.change(screen.getByRole('textbox', { name: 'Значение token' }), { target: { value: 'query-updated' } });
  form.reopen();
  expect(pathField('token')).toHaveValue('001:path-value');
  expect(form.pairs()).toEqual([['token', 'query-updated']]);
  expect(form.url()).toHaveValue('https://telegram.test/bot001:path-value/sendMessage?token=query-updated');
});

it('не создаёт поля пути для переменных в host, query, фрагменте и для закодированных скобок', () => {
  const form = openUrlForm({ httpRequestUrl: 'https://{host}.test/static/%7BnotAField%7D?chat={recipient}#{tab}' }, false);
  expect(screen.queryByRole('region', { name: 'Параметры пути' })).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Значение chat' })).toHaveValue('{recipient}');
  expect(form.url().value).toContain('%7BnotAField%7D');
});

it('сохраняет разделители внутри одного сегмента и оставляет подстановку переменной в исходном поле', () => {
  const form = openUrlForm({ httpRequestUrl: 'https://stock.test/zone/{zone}/copy/{zone}?lang=ru#part' }, false);
  const literal = 'Ряд/2?x#1%';
  setPath('zone', literal);
  const url = new URL(form.url().value);
  expect(url.pathname.split('/').map(decodeURIComponent)).toEqual(['', 'zone', literal, 'copy', literal]);
  expect(url.search).toBe('?lang=ru');
  expect(url.hash).toBe('#part');
  setPath('zone', '{warehouse.zone}');
  form.reopen();
  expect(pathField('zone')).toHaveValue('{warehouse.zone}');
  expect(form.url().value).toContain('/zone/{warehouse.zone}/copy/{warehouse.zone}');
  expect(within(screen.getByRole('region', { name: 'Параметры пути' })).getAllByRole('textbox')).toHaveLength(1);
});

it('после вставки другого URL и импорта cURL переопределяет поля пути без переноса прежних значений', () => {
  const form = openUrlForm({ httpRequestUrl: telegram }, false);
  setPath('token', '001:DEMO_old');
  const newAddress = 'https://stock.test/stores/{store}?page=1';
  fireEvent.paste(form.url(), { clipboardData: { getData: () => newAddress } });
  fireEvent.input(form.url(), { target: { value: newAddress }, inputType: 'insertFromPaste' });
  expect(pathField('store')).toHaveValue('');
  expect(screen.queryByRole('textbox', { name: 'token' })).toBeNull();
  setPath('store', '123');
  fireEvent.click(screen.getByRole('button', { name: 'Import cURL' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Импорт cURL команды' }));
  const imported = 'https://other.test/{token}/items/{item}?sort=desc#part';
  fireEvent.change(dialog.getByRole('textbox'), { target: { value: "curl '" + imported + "'" } });
  fireEvent.click(dialog.getByRole('button', { name: 'Импортировать' }));
  form.reopen();
  expect(form.url()).toHaveValue(imported);
  expect(pathField('token')).toHaveValue('');
  expect(pathField('item')).toHaveValue('');
  expect(screen.queryByRole('textbox', { name: 'store' })).toBeNull();
  expect(form.pairs()).toEqual([['sort', 'desc']]);
  expect(JSON.stringify(form.data())).not.toMatch(/DEMO_old|"123"/);
});

it('передаёт в Python-транспорт готовый Telegram-путь один раз и отправляет query отдельно от token', () => {
  const form = openUrlForm({ httpRequestMethod: 'GET', httpRequestUrl: telegram,
    httpRequestQueryParams: '[{"key":"chat_id","value":"42"}]' }, false);
  setPath('token', '003:DEMO_wire');
  form.reopen();
  expect(capturedUrl(form.data())).toBe('https://telegram.test/bot003:DEMO_wire/sendMessage?chat_id=42');
  expect(fetch).not.toHaveBeenCalled();
}, 30_000);
