/** @fileoverview Проверка полей результата HTTP-ноды и пояснений по схеме успешного ответа. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { OperationTemplate } from '@shared/api-collections/types';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { HttpResponseSettings } from './http-response-settings';

/** Данные обычной HTTP-ноды с настроенным именем переменной. */
const manual = nodeSchema.parse({
  id: 'warehouse', type: 'http_request', position: { x: 0, y: 0 },
  data: { httpRequestResponseVariable: 'parcel', httpRequestResponseFormat: 'json' },
}).data;

/** Та же нода, добавленная из сохранённой API-коллекции. */
const fromCollection = { ...manual, httpCollectionOperation: {
  collectionTitle: 'Доставка', operationId: 'getParcel', method: 'GET' as const, path: '/parcels/{id}',
} };

/** Поля ответа указаны в описании API склада. */
const success: NonNullable<OperationTemplate['successResponse']> = {
  status: '200', description: 'Данные посылки', mediaType: 'application/json', fields: ['tracking_id', 'city'],
};

afterEach(cleanup);

/** Ищет элементы по точному доступному имени, поддерживаемому запросом роли. */
it('показывает подписи полей и обновляет пояснение при смене переменной', () => {
  const update = vi.fn();
  const view = render(<HttpResponseSettings data={fromCollection} successResponse={success} onUpdate={update} />);
  const input = screen.getByRole('textbox', { name: 'Ответ сохранить в' });
  expect(screen.getByText('Ответ сохранить в', { exact: true })).toBeVisible();
  expect(input).toHaveValue('parcel');
  const format = screen.getByRole('combobox', { name: 'Формат ответа' });
  expect(screen.getByText('Формат ответа', { exact: true })).toHaveAttribute('for', format.id);
  expect(format).toHaveTextContent('JSON');
  expect(view.container).toHaveTextContent('getParcel');
  expect(input).toHaveAccessibleDescription(/\{parcel\}/);
  expect(view.container).toHaveTextContent('Данные посылки');
  expect(view.container).toHaveTextContent('tracking_id');
  expect(view.container).toHaveTextContent('city');

  fireEvent.change(input, { target: { value: 'delivery_result' } });
  expect(update).toHaveBeenLastCalledWith({ httpRequestResponseVariable: 'delivery_result' });
  view.rerender(<HttpResponseSettings data={{ ...fromCollection, httpRequestResponseVariable: 'delivery_result' }}
    successResponse={success} onUpdate={update} />);
  expect(input).toHaveValue('delivery_result');
  expect(input).toHaveAccessibleDescription(/\{delivery_result\}/);
});

it('при HTTP 204 сообщает об отсутствии тела и не предлагает поля прошлого ответа', () => {
  const view = render(<HttpResponseSettings data={fromCollection} successResponse={success} onUpdate={vi.fn()} />);
  view.rerender(<HttpResponseSettings data={fromCollection} onUpdate={vi.fn()}
    successResponse={{ status: '204', description: 'Удалено' }} />);
  expect(view.container).toHaveTextContent(/без тела|нет тела|тело отсутствует|не содержит тела/i);
  expect(view.container).toHaveTextContent('HTTP 204');
  expect(view.container).not.toHaveTextContent('tracking_id');
  expect(view.container).not.toHaveTextContent('city');
});

it('для ответа без схемы и ручного API использует общую подсказку', () => {
  const view = render(<HttpResponseSettings data={fromCollection} successResponse={success} onUpdate={vi.fn()} />);
  view.rerender(<HttpResponseSettings data={fromCollection} onUpdate={vi.fn()}
    successResponse={{ status: '201', mediaType: 'application/json' }} />);
  expect(view.container).toHaveTextContent('getParcel');
  expect(view.container).toHaveTextContent('HTTP 201');
  expect(view.container).toHaveTextContent('application/json');
  expect(view.container).not.toHaveTextContent('tracking_id');
  expect(view.container).not.toHaveTextContent('city');

  view.rerender(<HttpResponseSettings data={manual} onUpdate={vi.fn()} />);
  expect(view.container).toHaveTextContent('Сюда попадут данные ответа от API.');
  expect(view.container).toHaveTextContent('{parcel}');
  expect(view.container).not.toHaveTextContent('getParcel');
  expect(view.container).not.toHaveTextContent('tracking_id');
});

/** Проверяет значения переменной через поле с точным доступным именем. */
it('различает отсутствующее имя старой ноды и явно очищенную переменную', () => {
  const view = render(<HttpResponseSettings data={{ ...manual, httpRequestResponseVariable: undefined }} onUpdate={vi.fn()} />);
  const input = screen.getByRole('textbox', { name: 'Ответ сохранить в' });
  expect(input).toHaveValue('response');
  expect(view.container).toHaveTextContent('{response}');

  view.rerender(<HttpResponseSettings data={{ ...manual, httpRequestResponseVariable: '' }} onUpdate={vi.fn()} />);
  expect(input).toHaveValue('');
  expect(view.container).toHaveTextContent(/Введите имя переменной/i);
  expect(view.container).not.toHaveTextContent('{response}');
});

/** Находит пакетное поле по роли и его полному доступному имени. */
it('в пакетном режиме редактирует переменную списка результатов', () => {
  const update = vi.fn();
  render(<HttpResponseSettings data={{ ...manual, httpRequestBatchEnabled: true, httpRequestBatchResultVariable: 'parcels' }}
    successResponse={success} onUpdate={update} />);
  const input = screen.getByRole('textbox', { name: 'Список результатов сохранить в' });
  expect(input).toHaveValue('parcels');
  expect(screen.queryByRole('textbox', { name: 'Ответ сохранить в' })).toBeNull();
  expect(screen.queryByRole('combobox', { name: 'Формат ответа' })).toBeNull();
  fireEvent.change(input, { target: { value: 'shipment_list' } });
  expect(update).toHaveBeenLastCalledWith({ httpRequestBatchResultVariable: 'shipment_list' });
});
