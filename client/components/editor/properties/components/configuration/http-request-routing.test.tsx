/** @fileoverview Проверка назначения выходов HTTP-запроса через свойства ноды редактора. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, onTestFinished, vi } from 'vitest';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { HttpRequestConfiguration } from './http-request-configuration';

const position = { x: 0, y: 0 };
const success = nodeSchema.parse({ id: 'old', type: 'message', position, data: { messageText: 'Готово' } });
const failed = nodeSchema.parse({ id: 'failed', type: 'message', position, data: { messageText: 'Повторить' } });
afterEach(cleanup);

/**
 * Открывает управляемую панель запроса с назначениями на двух листах.
 * @param data - Исходные данные запроса.
 * @returns Текущий черновик и история изменений.
 */
function openRouting(data: Partial<Node['data']>) {
  let node = nodeSchema.parse({ id: 'http', type: 'http_request', position, data });
  const cache = new QueryClient();
  const targets = [{ node, sheetName: 'Заказы' }, { node: success, sheetName: 'Заказы' }, { node: failed, sheetName: 'Повторы' }];
  const change = vi.fn((_: string, patch: Partial<Node['data']>) => {
    node = { ...node, data: { ...node.data, ...patch } };
    view.rerender(panel());
  });
  const panel = () => <QueryClientProvider client={cache}>
    <HttpRequestConfiguration selectedNode={node} transitionTargets={targets} onNodeUpdate={change} />
  </QueryClientProvider>;
  const view = render(panel());
  return { current: () => node.data, change };
}

it('показывает прежний переход у старого запроса без возможности включить два выхода', () => {
  openRouting({ autoTransitionTo: 'old', enableAutoTransition: false });
  expect(screen.getByRole('combobox', { name: 'После запроса перейти к' })).toHaveTextContent('Готово');
  expect(screen.queryByText('Успех / Ошибка')).toBeNull();
  expect(screen.queryByRole('combobox', { name: 'При ошибке перейти к' })).toBeNull();
});

it('позволяет вернуть общий переход у сохранённого запроса с двумя выходами', () => {
  const form = openRouting({ autoTransitionTo: 'old', httpRequestRoutingMode: 'success_error', httpRequestErrorTarget: 'failed' });
  expect(screen.getByRole('combobox', { name: 'При успехе перейти к' })).toHaveTextContent('Готово');
  expect(screen.getByRole('combobox', { name: 'При ошибке перейти к' })).toHaveTextContent('Повторы');
  fireEvent.click(screen.getByRole('button', { name: 'Вернуть общий выход «После запроса»' }));
  expect(screen.queryByRole('combobox', { name: 'При ошибке перейти к' })).toBeNull();
  expect(form.current()).toMatchObject({ autoTransitionTo: 'old', httpRequestErrorTarget: 'failed', httpRequestRoutingMode: 'after_request' });
  expect(screen.queryByText('Успех / Ошибка')).toBeNull();
});

it('назначает сбой на соседний лист и убирает его с клавиатуры без изменения успеха', async () => {
  /** Эмулятор DOM не прокручивает список при перемещении клавиатурного фокуса. */
  const scroll = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  onTestFinished(() => { HTMLElement.prototype.scrollIntoView = scroll; });
  const form = openRouting({ autoTransitionTo: 'old', httpRequestRoutingMode: 'success_error' });
  const picker = screen.getByRole('combobox', { name: 'При ошибке перейти к' });
  fireEvent.keyDown(picker, { key: 'Enter' });
  const choices = within(await screen.findByRole('listbox'));
  expect(choices.queryByRole('option', { name: /http \|/ })).toBeNull();
  fireEvent.keyDown(choices.getByRole('option', { name: /Повторить.*Повторы/ }), { key: 'Enter' });
  expect(form.change).toHaveBeenLastCalledWith('http', { httpRequestErrorTarget: 'failed' });
  expect(picker).toHaveTextContent('Повторить');
  fireEvent.keyDown(picker, { key: 'Enter' });
  fireEvent.keyDown(within(await screen.findByRole('listbox')).getByRole('option', { name: 'Без перехода' }), { key: 'Enter' });
  expect(form.change).toHaveBeenLastCalledWith('http', { httpRequestErrorTarget: '' });
  expect(form.current().autoTransitionTo).toBe('old');
});

it('пакетный запрос со старым или сохранённым режимом оставляет без настроек двух выходов', () => {
  openRouting({ httpRequestRoutingMode: 'success_error', httpRequestBatchEnabled: true, httpRequestErrorTarget: 'failed' });
  expect(screen.queryByRole('radio', { name: 'Успех / Ошибка' })).toBeNull();
  expect(screen.queryByRole('combobox', { name: 'При ошибке перейти к' })).toBeNull();
});
