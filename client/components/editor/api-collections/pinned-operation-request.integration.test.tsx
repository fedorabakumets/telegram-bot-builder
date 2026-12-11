/** @fileoverview Сквозная проверка закреплённых полей от палитры и формы до карточки и вызова транспорта ботом. */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { parseOpenApi } from '@shared/api-collections/parser';
import { resolveOperationTemplate } from '@shared/api-collections/operation-template';
import type { CollectionMeta } from '@shared/api-collections/types';
import { HttpRequestParameters } from '../properties/components/configuration/http-request-parameters';
import { getOperationPreviewParameters } from './operation-card-value';
import { buildCollectionComponent } from './operation-template';

/**
 * Собирает стандартный Python-обработчик в серверном окружении и перехватывает вызов транспорта.
 * @param nodes - Последовательные снимки узла, которые пользователь получил в редакторе.
 * @returns Адрес и заголовки каждого исходящего запроса.
 */
function preparedRequests(nodes: Array<ReturnType<typeof nodeSchema.parse>>) {
  const renderer = [
    "import { readFileSync } from 'node:fs';",
    "import { generateHttpRequestFields, generateHttpRequestFromNode } from './lib/templates/http-request/http-request.renderer.ts';",
    "const nodes = JSON.parse(readFileSync(0, 'utf8'));",
    "process.stdout.write(JSON.stringify(nodes.map(node => generateHttpRequestFields() + '\\n' + generateHttpRequestFromNode(node))));",
  ].join('\n');
  const code = execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', renderer], {
    input: JSON.stringify(nodes), encoding: 'utf8', timeout: 15_000,
  });
  const fixture = resolve('lib/tests/fixtures/capture-http-collection-requests.py');
  return JSON.parse(execFileSync(process.env.PYTHON || 'python', ['-X', 'utf8', fixture], {
    input: code, encoding: 'utf8', timeout: 10_000,
  }));
}

it('передаёт закреплённый параметр только после ввода и сохраняет старые явно добавленные пустые пары', () => {
  const collection: CollectionMeta = { id: '84dbd194-faa3-4f2c-a103-0b85cb729372', title: 'Склад', apiVersion: '1',
    openapiVersion: '3.1.0', operationCount: 1, createdAt: '' };
  const parameters = [
    { name: 'page', in: 'query', schema: { title: 'Номер страницы', type: 'integer' } },
    { name: 'X-Mode', in: 'header', schema: { title: 'Режим запроса', type: 'string' } },
    { name: 'silent', in: 'query', schema: { type: 'boolean' } },
  ];
  /**
   * Строит ответ на открытие операции после очередной настройки видимости автором.
   * @param visible - Закреплены ли необязательные параметры в настройках коллекции.
   * @returns Проверенный шаблон выбранной операции.
   */
  function descriptor(visible: boolean) {
    const operation = { parameters, 'x-botcraft-visible-fields': visible ? parameters.map(({ in: location, name }) => ({ in: location, name })) : [] };
    const { document } = parseOpenApi(JSON.stringify({ openapi: '3.1.0', info: { title: 'Склад', version: '1' },
      servers: [{ url: 'https://stock.test' }], paths: { '/items': { get: operation } } }));
    return resolveOperationTemplate(document, '/items', 'GET')!;
  }
  const operation = descriptor(true);
  const fields = operation.parameters;
  const component = buildCollectionComponent(collection, operation);
  let node = nodeSchema.parse({ id: 'request', type: component.type, position: { x: 0, y: 0 }, data: component.defaultData });
  let hints = fields;
  const snapshots = [node];
  /**
   * Стандартный обработчик свойств заменяет только те настройки, которые отредактировал пользователь.
   * @param patch - Поля, сохранённые формой HTTP-ноды.
   */
  function update(patch: Partial<typeof node.data>) {
    node = { ...node, data: { ...node.data, ...patch } };
    view.rerender(form());
  }
  /**
   * Показывает обе секции текущего запроса.
   * @returns Связанные с текущей нодой настройки параметров и заголовков.
   */
  function form() {
    return <>{(['query', 'header'] as const).map(location => <HttpRequestParameters key={location} location={location}
      data={node.data} parameterHints={hints} onUpdate={update} />)}</>;
  }
  const view = render(form());
  expect(screen.getByText('Номер страницы')).toBeVisible();
  expect(screen.getByText('Режим запроса')).toBeVisible();
  expect(screen.getByRole('spinbutton', { name: 'Значение page' })).toHaveAccessibleDescription('Номер страницы');
  expect(screen.getByRole('textbox', { name: 'Значение X-Mode' })).toHaveAccessibleDescription('Режим запроса');
  expect(getOperationPreviewParameters(node.data)).toEqual([]);
  expect(node.data.httpRequestQueryParams).toBe('');
  expect(node.data.httpRequestHeaders).toBe('');
  expect(JSON.stringify(node.data.httpCollectionOperation)).not.toContain('showInitially');
  const edit = (name: string, value: string) => fireEvent.change(screen.getByLabelText('Значение ' + name), { target: { value } });
  edit('page', '0');
  edit('X-Mode', 'fast');
  snapshots.push(node);
  expect(getOperationPreviewParameters(node.data)).toEqual([{ label: 'Номер страницы', value: '0' }]);
  // После переноса ноды и отключения видимости у автора заполненные пары остаются явными.
  node = nodeSchema.parse(JSON.parse(JSON.stringify(node)));
  hints = descriptor(false).parameters;
  view.rerender(form());
  expect(screen.getByRole('spinbutton', { name: 'Значение page' })).toHaveValue(0);
  expect(screen.getByRole('textbox', { name: 'Значение X-Mode' })).toHaveValue('fast');
  snapshots.push(node);
  hints = fields;
  view.rerender(form());
  edit('page', '');
  fireEvent.click(screen.getByRole('button', { name: 'Очистить X-Mode' }));
  snapshots.push(node);
  expect(getOperationPreviewParameters(node.data)).toEqual([]);
  // Старый проект мог намеренно передавать пустое значение. Появление подсказок само по себе данных не меняет.
  node = { ...node, data: { ...node.data, httpRequestQueryParams: '[{"key":"page","value":""}]', httpRequestHeaders: '{"X-Mode":""}' } };
  view.rerender(form());
  snapshots.push(node);
  expect(getOperationPreviewParameters(node.data)).toEqual([{ label: 'Номер страницы', value: 'не задано' }]);
  // Отправляемый Python-код получает false и true как разные значения, а пропущенный ключ исчезает из URL.
  for (const label of ['Нет', 'Да', 'Не передавать']) {
    const select = screen.getByRole('combobox', { name: 'Значение silent' });
    const value = within(select).getByRole<HTMLOptionElement>('option', { name: label }).value;
    fireEvent.change(select, { target: { value } });
    snapshots.push(node);
  }
  const url = 'https://stock.test/items';
  const filled = { url: url + '?page=0', headers: { 'X-Mode': 'fast' } };
  expect(preparedRequests(snapshots)).toEqual([
    { url, headers: {} }, filled, filled, { url, headers: {} }, { url: url + '?page=', headers: { 'X-Mode': '' } },
    { url: url + '?page=&silent=false', headers: { 'X-Mode': '' } },
    { url: url + '?page=&silent=true', headers: { 'X-Mode': '' } },
    { url: url + '?page=', headers: { 'X-Mode': '' } },
  ]);
}, 30_000);
