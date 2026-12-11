/** @fileoverview Проверка справки JSON-тела при выборе доставки, самовывоза и переменных сценария. */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { OperationBodyField, OperationRequiredRule } from '@shared/api-collections/types';
import { parseOpenApi } from '@shared/api-collections/parser';
import { resolveOperationTemplate } from '@shared/api-collections/operation-template';
import { HttpBodyFieldGuide } from './http-body-field-guide';

/** Условие доставки с адресом и самовывоза с пунктом выдачи. */
const delivery: OperationRequiredRule = {
  field: 'delivery', equals: true, matchesWhenMissing: false, thenRequired: ['address'], elseRequired: ['pickupId'],
};

/** Поля с описаниями из спецификации магазина. */
const fields: OperationBodyField[] = [
  { name: 'delivery', type: 'boolean', required: true, title: 'Доставка' },
  { name: 'address', type: 'string', required: false, description: 'Улица и номер дома.' },
  { name: 'pickupId', type: 'string', required: false, title: 'Пункт выдачи' },
];

/**
 * Находит статус в строке конкретного свойства.
 * @param name - Имя свойства JSON.
 * @returns Поиск по содержимому строки.
 */
function row(name: string) {
  return within(screen.getByText(name, { selector: 'code' }).closest('li')!);
}

describe('Справка по телу запроса', () => {
  it('показывает справку из схемы и меняет ветку при редактировании исходного JSON', () => {
    const schema = {
      type: 'object', required: ['delivery'], properties: {
        delivery: { type: 'boolean', title: 'Доставка' },
        address: { type: 'string', description: 'Улица и номер дома.' },
        pickupId: { type: 'string', title: 'Пункт выдачи' },
      },
      if: { properties: { delivery: { const: true } }, required: ['delivery'] },
      then: { required: ['address'] }, else: { required: ['pickupId'] },
    };
    const requestBody = { description: 'Заказ в магазине.', content: { 'application/json': { schema } } };
    const { document } = parseOpenApi(JSON.stringify({ openapi: '3.1.0', info: { title: 'Магазин', version: '1' },
      paths: { '/orders': { post: { requestBody, responses: {} } } } }));
    const descriptor = resolveOperationTemplate(document, '/orders', 'POST')!.requestBody!;
    const guide = (body: string) => <HttpBodyFieldGuide fields={descriptor.fields} rules={descriptor.requiredRules}
      body={body} description={descriptor.description} />;
    const { rerender } = render(guide('{"delivery":true}'));
    expect(screen.getByText('Заказ в магазине.')).toBeVisible();
    expect(row('address').getByText('Улица и номер дома.')).toBeVisible();
    expect(row('address').getByText('Обязательно · отсутствует в JSON')).toBeVisible();
    expect(row('address').getByText('*')).toBeVisible();
    expect(row('address').getByText('Обязательно, если delivery = true.')).toBeVisible();
    expect(row('pickupId').getByText('Необязательно')).toBeVisible();
    expect(row('pickupId').queryByText('*')).toBeNull();
    rerender(guide('{"delivery":true,"address":"{user.address}"}'));
    expect(row('address').getByText('Обязательно')).toBeVisible();
    rerender(guide('{"delivery":false}'));
    expect(row('address').getByText('Необязательно')).toBeVisible();
    expect(row('pickupId').getByText('Обязательно · отсутствует в JSON')).toBeVisible();
    rerender(guide('{"delivery":"true"}'));
    expect(row('pickupId').getByText('Обязательно · отсутствует в JSON')).toBeVisible();
  });

  it('сохраняет обе ветки как условные для неизвестного значения, черновика и шаблона целого тела', () => {
    const guide = (body: string) => <HttpBodyFieldGuide fields={fields} rules={[delivery]} body={body} />;
    const { rerender } = render(guide(''));
    for (const body of ['{"delivery":"{order.delivery}"}', '{"delivery":{значение}}', '{"{поле}":true}', '{order}', '{"delivery":', '[]']) {
      rerender(guide(body));
      expect(row('address').getByText('По условию')).toBeVisible();
      expect(row('pickupId').getByText('По условию')).toBeVisible();
      expect(screen.queryByText(/отсутствует в JSON/u)).toBeNull();
    }
  });

  it('учитывает отсутствие ключа, обязательность обеих веток и правила нескольких условий', () => {
    const alternate = { ...delivery, matchesWhenMissing: true, thenRequired: ['address', 'pickupId'] };
    const { rerender } = render(<HttpBodyFieldGuide fields={fields} body="{}" rules={[alternate]} />);
    expect(row('address').getByText('Обязательно · отсутствует в JSON')).toBeVisible();
    expect(row('address').getByText('Обязательно, если delivery = true или поле отсутствует.')).toBeVisible();
    rerender(<HttpBodyFieldGuide fields={fields} body='{"delivery":"{flag}","region":null}' rules={[
      alternate, { field: 'region', equals: null, matchesWhenMissing: false, thenRequired: ['address'], elseRequired: [] },
    ]} />);
    expect(row('pickupId').getByText('Обязательно · отсутствует в JSON')).toBeVisible();
    expect(row('address').getByText('Обязательно · отсутствует в JSON')).toBeVisible();
  });

  it('показывает описание пустой схемы и скрывает значения чувствительных сравнений', () => {
    const { rerender } = render(<HttpBodyFieldGuide fields={[]} body="" />);
    expect(screen.queryByText('Поля JSON по схеме')).toBeNull();
    rerender(<HttpBodyFieldGuide fields={[]} body="" description="Вложенный объект по схеме." />);
    expect(screen.getByText('Вложенный объект по схеме.')).toBeVisible();
    rerender(<HttpBodyFieldGuide fields={[...fields, { name: 'access', type: 'string', required: false, sensitive: true }]}
      body='{"access":"значение-пользователя"}' rules={[{ ...delivery, field: 'access', equals: 'секрет-из-схемы' }]} />);
    expect(row('address').getByText('Зависит от поля access.')).toBeVisible();
    expect(screen.queryByText(/секрет-из-схемы|значение-пользователя/u)).toBeNull();
  });
});
