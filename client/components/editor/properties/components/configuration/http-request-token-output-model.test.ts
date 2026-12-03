/** @fileoverview Проверка назначения переменной токена при правке пути и замене источника запроса. */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { readHttpPathTokenOutput } from '@shared/http-path-token-output';
import { editHttpPathParameter, reconcileHttpPathEdit, setHttpPathTokenVariable } from './http-request-path-model';
import { openUrlForm } from './http-request-url.test-fixture';

const address = 'https://first.example/bot{token}/send';
const destination = 'saved_token';

/**
 * Настраивает назначение штатным способом для литерала, ссылки либо исходного места подстановки.
 * @param value - Значение поля пути или отсутствие явного ввода.
 * @returns Данные HTTP-ноды после сохранения в редакторе.
 */
function configured(value?: string) {
  const start = { httpRequestUrl: address };
  const source = value === undefined ? start : { ...start, ...editHttpPathParameter(start, 'token', value) };
  return { ...source, ...setHttpPathTokenVariable(source, destination) };
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('берёт исходный текст только из точного token в пути, даже при одноимённом query', () => {
  const node = configured('part/{credentials.value}');
  expect(readHttpPathTokenOutput({ ...node, httpRequestUrl: node.httpRequestUrl + '?token=query#token' }))
    .toEqual({ name: destination, source: 'part/{credentials.value}' });
  for (const url of ['https://{token}.example/p', '/p?token={token}', '/p#{token}', '/p/{access_token}', '/p/{Token}']) {
    const data = { httpRequestUrl: url };
    expect(setHttpPathTokenVariable(data, destination)).toEqual({});
    expect(readHttpPathTokenOutput({ ...data, httpRequestPathTokenVariable: destination })).toBeUndefined();
  }
});

it('сохраняет назначение при правке значения поля и при обычной правке общего адреса', () => {
  const node = configured('first');
  const fromField = { ...node, ...editHttpPathParameter(node, 'token', '{another}') };
  expect(readHttpPathTokenOutput(fromField)).toEqual({ name: destination, source: '{another}' });
  const url = address.replace('{token}', 'second') + '?token=query#fragment';
  const fromUrl = { ...node, httpRequestUrl: url, ...reconcileHttpPathEdit(node, url) };
  expect(readHttpPathTokenOutput(fromUrl)).toEqual({ name: destination, source: 'second' });
});

it('узнаёт первое значение исходного места token при ручной правке общего адреса', () => {
  const node = configured();
  const url = address.replace('{token}', 'second');
  expect(readHttpPathTokenOutput({ ...node, ...reconcileHttpPathEdit(node, url), httpRequestUrl: url }))
    .toEqual({ name: destination, source: 'second' });
});

it('сохраняет действующее старое назначение при изменении только query и фрагмента', () => {
  const legacy = { httpRequestUrl: address, httpRequestPathTokenVariable: destination };
  const url = address + '?token=query#other';
  const changed = { ...legacy, ...reconcileHttpPathEdit(legacy, url), httpRequestUrl: url };
  expect(readHttpPathTokenOutput(changed)).toEqual({ name: destination, source: '{token}' });
});

it('сбрасывает назначение при смене API, даже с прежней формой пути и новым литералом', () => {
  const node = configured('first');
  for (const url of ['https://second.example/botfirst/send', 'https://second.example/botsecond/send', 'https://first.example/other/{token}']) {
    const next = { ...node, ...reconcileHttpPathEdit(node, url), httpRequestUrl: url };
    expect(next.httpRequestPathTokenVariable).toBe('');
    expect(readHttpPathTokenOutput(next)).toBeUndefined();
  }
});

it('не оживляет назначение из несовместимых метаданных даже после правки соседнего параметра пути', () => {
  const stale = { ...configured('old'), httpRequestUrl: 'https://first.example/another/{token}/{id}' };
  expect(readHttpPathTokenOutput(stale)).toBeUndefined();
  const edited = { ...stale, ...editHttpPathParameter(stale, 'id', '3') };
  expect(readHttpPathTokenOutput(edited)).toBeUndefined();
  expect(edited.httpRequestPathTokenVariable).toBe('');
});

it('отличает старую ноду без метаданных от явно сброшенного или неполного источника', () => {
  const legacy = { httpRequestUrl: address, httpRequestPathTokenVariable: destination };
  expect(readHttpPathTokenOutput(legacy)).toEqual({ name: destination, source: '{token}' });
  expect(readHttpPathTokenOutput({ ...legacy, httpRequestPathTemplate: '', httpRequestPathValues: [] })).toBeUndefined();
  expect(readHttpPathTokenOutput({ ...legacy, httpRequestPathValues: [{ name: 'token', value: 'orphan' }] })).toBeUndefined();
});

it('импорт cURL с тем же путём на другом сервере отключает старое назначение', () => {
  const form = openUrlForm(configured('first'), false);
  const newAddress = 'https://second.example/botfirst/send?token=query';
  fireEvent.click(screen.getByRole('button', { name: 'Import cURL' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Импорт cURL команды' }));
  fireEvent.change(dialog.getByRole('textbox'), { target: { value: "curl '" + newAddress + "'" } });
  fireEvent.click(dialog.getByRole('button', { name: 'Импортировать' }));
  expect(form.url()).toHaveValue(newAddress);
  expect(readHttpPathTokenOutput(form.data())).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
});

it('позволяет стереть старое и набрать новое значение в общей строке URL за одно редактирование', () => {
  const form = openUrlForm(configured('first'), false);
  const field = form.url();
  fireEvent.focus(field);
  for (const token of ['', 'n', 'new']) {
    fireEvent.change(field, { target: { value: address.replace('{token}', token) } });
  }
  fireEvent.blur(field);
  expect(readHttpPathTokenOutput(form.data())).toEqual({ name: destination, source: 'new' });
  expect(fetch).not.toHaveBeenCalled();
});

it('не переносит назначение между нодами при смене выбранной карточки с открытым редактором URL', () => {
  const form = openUrlForm(configured('first'), false);
  fireEvent.focus(form.url());
  const secondAddress = address.replace('{token}', 'first');
  form.selectNode('another', { httpRequestUrl: secondAddress });
  fireEvent.change(form.url(), { target: { value: secondAddress + '?limit=2' } });
  fireEvent.blur(form.url());
  expect(readHttpPathTokenOutput(form.data())).toBeUndefined();
  expect(form.data().httpRequestPathTokenVariable).toBeFalsy();
});
