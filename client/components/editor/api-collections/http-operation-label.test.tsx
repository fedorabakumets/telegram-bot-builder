/** @fileoverview Проверяет подписи операций на двух масштабах и редактирование необязательных параметров. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { NodeHeader } from '../canvas/canvas-node/node-header';
import { CanvasNodeOverview } from '../canvas/canvas-node/canvas-node-overview';
import { HttpRequestPreview } from '../canvas/canvas-node/http-request-preview';
import { HttpRequestParameters } from '../properties/components/configuration/http-request-parameters';
import { openParameterPicker } from '../properties/components/configuration/http-parameter-picker.test-helpers';

/** Формирует карточку с реальными значениями по умолчанию из схемы ноды. */
function makeNode(data: Partial<Node['data']>, type: Node['type'] = 'http_request') {
  return nodeSchema.parse({ id: 'test-node', position: { x: 0, y: 0 }, type, data });
}
/** Исходная операция с идентификатором в шаблоне пути. */
const source = { collectionTitle: 'Локальная станция', method: 'GET', path: '/stations/{id}' } as const;
afterEach(cleanup);
describe('Карточка HTTP-ноды на холсте', () => {
  it.each([false, true])('показывает фактическую переменную ответа для коллекционной ноды %s', fromCollection => {
    const node = makeNode(fromCollection ? { httpCollectionOperation: source } : {});
    const { container, rerender } = render(<HttpRequestPreview node={node} />);
    expect(container).toHaveTextContent('Данные от API → {response}');
    node.data.httpRequestResponseVariable = '';
    rerender(<HttpRequestPreview node={node} />);
    expect(container).not.toHaveTextContent('Данные от API →');
    node.data.httpRequestResponseVariable = 'payload';
    node.data.httpRequestBatchResultVariable = 'rows';
    rerender(<HttpRequestPreview node={node} />);
    expect(container).toHaveTextContent('Данные от API → {payload}');
    expect(container).not.toHaveTextContent('{rows}');
    node.data.httpRequestBatchEnabled = true;
    rerender(<HttpRequestPreview node={node} />);
    expect(container).toHaveTextContent('Результаты → {rows}');
    expect(container).not.toHaveTextContent('{payload}');
    for (const empty of [undefined, '']) {
      node.data.httpRequestBatchResultVariable = empty;
      rerender(<HttpRequestPreview node={node} />);
      expect(container).not.toHaveTextContent(/(?:Данные от API →|Результаты →)/);
    }
  });

  it.each([
    { titles: { summary: 'Состояние станции', operationId: 'getStation' }, expected: 'Состояние станции' },
    { titles: { operationId: 'getStation' }, expected: 'getStation' },
    { titles: {}, expected: 'GET /stations/{id}' },
  ])('отображает $expected, путь из коллекции и текущие значения query', ({ titles, expected }) => {
    const node = makeNode({
      httpRequestUrl: 'https://example.test/stations/42?key=private-value&lang=ru',
      httpCollectionOperation: { ...source, ...titles },
    });
    const { container, rerender } = render(<><NodeHeader node={node} /><HttpRequestPreview node={node} /></>);
    for (const overview of [false, true]) {
      if (overview) rerender(<CanvasNodeOverview node={node} />);
      expect(container).toHaveTextContent(`API-запрос · ${expected}`);
      expect(container).toHaveTextContent('Локальная станция · GET /stations/{id}');
      expect(container).toHaveTextContent('key: private-valuelang: ru');
    }
  });

  it('сохраняет названия ручной HTTP-ноды и встроенной ноды сообщения', () => {
    const node = makeNode({ httpRequestUrl: 'https://example.test/ping?lang=ru&access=private-value', httpRequestAuthQueryName: 'access' });
    const { container, rerender } = render(<><NodeHeader node={node} /><HttpRequestPreview node={node} /></>);
    expect(container).toHaveTextContent('HTTP запрос');
    expect(container).toHaveTextContent('https://example.test/ping?lang=ru&access=private-value');
    rerender(<NodeHeader node={makeNode({ messageText: 'Привет' }, 'message')} />);
    expect(container).toHaveTextContent('Сообщение');
    expect(container).not.toHaveTextContent('API-запрос');
  });

  it('показывает четыре строки зарядной станции на обоих масштабах без значений авторизации', () => {
    const node = makeNode({
      httpRequestResponseVariable: 'status', httpRequestAuthType: 'bearer', httpRequestAuthBearerToken: 'private-value',
      httpRequestQueryParams: JSON.stringify([{ key: 'ConnectorID', value: '1' }]),
      httpCollectionOperation: { collectionTitle: 'Зарядные станции', method: 'GET', path: '/main.php',
        summary: 'Запустить зарядку', cardParameters: [{ name: 'ConnectorID', type: 'integer' }] },
    });
    const { container, rerender } = render(<><NodeHeader node={node} /><HttpRequestPreview node={node} /></>);
    for (const overview of [false, true]) {
      if (overview) rerender(<CanvasNodeOverview node={node} />);
      expect(Array.from(container.querySelectorAll('h3,p'), row => row.textContent)).toEqual([
        'API-запрос · Запустить зарядку', 'Зарядные станции · GET /main.php', 'Коннектор: 1', 'Данные от API → {status}',
      ]);
      expect(container.innerHTML).not.toMatch(/private-value|params|Bearer/);
    }
    node.data.httpRequestPreviewParameter = '';
    node.data.httpRequestResponseVariable = 'payload';
    rerender(<HttpRequestPreview node={node} />);
    /** Старое сохранённое отключение больше не скрывает параметры. */
    expect(container).toHaveTextContent('Коннектор: 1');
    expect(container).toHaveTextContent('Данные от API → {payload}');
  });
  it('показывает передаваемые и отключённые параметры sendMessage при обоих масштабах холста', () => {
    const node = makeNode({
      httpCollectionOperation: { collectionTitle: 'Telegram Bot API', method: 'POST', path: '/sendMessage', operationId: 'sendMessage' },
      httpRequestOmittedParameters: [{ in: 'query', name: 'chat_id', index: 1 }, { in: 'header', name: 'X-Api-Key' }],
      httpRequestQueryParams: JSON.stringify([
        { key: 'text', value: 'привет' }, { key: 'parse_mode', value: '' }, { key: 'token', value: 'private-value' },
      ]),
    });
    const { container, rerender } = render(<HttpRequestPreview node={node} />);
    for (const overview of [false, true]) {
      if (overview) rerender(<CanvasNodeOverview node={node} />);
      expect(Array.from(container.querySelectorAll('[data-operation-query-row]'), row => row.textContent)).toEqual([
        'text: привет', 'chat_id: Не передаётся', 'parse_mode: не задано', 'token: private-value',
      ]);
      expect(screen.getByText('Не передаётся')).toHaveClass('text-muted-foreground');
    }
    node.data.httpRequestQueryParams = JSON.stringify([{ key: 'text', value: 'До встречи!' }, { key: 'silent', value: 'false' }]);
    rerender(<HttpRequestPreview node={node} />);
    expect(container).toHaveTextContent('text: До встречи!');
    expect(container).toHaveTextContent('silent: false');
    expect(container).not.toHaveTextContent('parse_mode');
  });
});

describe('Необязательные параметры операции', () => {
  it('добавляет поле старой ноды без описания, даёт ввести значение и исключает повтор', async () => {
    const { data } = makeNode({
      httpCollectionOperation: { ...source, optionalParameters: [
        { in: 'query', name: 'chat_id' }, { in: 'query', name: 'silent' },
        { in: 'header', name: 'X-Region' }, { in: 'header', name: 'X-Paging' },
      ] },
      httpRequestQueryParams: '[{"key":"text","value":"Привет"}]',
      httpRequestHeaders: '{"x-region":"eu"}',
    });
    const onUpdate = vi.fn();
    const { rerender } = render(<HttpRequestParameters data={data} location="query" onUpdate={onUpdate} />);
    expect(onUpdate).not.toHaveBeenCalled();
    const chat = (await openParameterPicker('query')).getByRole('option', { name: 'chat_id' });
    expect(chat).toHaveAccessibleDescription('');
    expect(chat.textContent).toBe('chat_id');
    fireEvent.click(chat);
    const withQuery = onUpdate.mock.lastCall![0];
    expect(JSON.parse(withQuery.httpRequestQueryParams)).toEqual([
      { key: 'text', value: 'Привет' }, { key: 'chat_id', value: '' },
    ]);
    rerender(<HttpRequestParameters data={{ ...data, ...withQuery }} location="query" onUpdate={onUpdate} />);
    const query = await openParameterPicker('query');
    expect(query.queryByRole('option', { name: 'chat_id' })).toBeNull();
    fireEvent.keyDown(query.getByRole('option', { name: 'silent' }), { key: 'Escape' });
    fireEvent.change(screen.getAllByPlaceholderText('значение')[1], { target: { value: '{chat}' } });
    expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestQueryParams)[1].value).toBe('{chat}');
    rerender(<HttpRequestParameters data={data} location="header" onUpdate={onUpdate} />);
    const headers = await openParameterPicker('header');
    expect(headers.queryByRole('option', { name: 'X-Region' })).toBeNull();
    fireEvent.click(headers.getByRole('option', { name: 'X-Paging' }));
    expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestHeaders)).toEqual({ 'x-region': 'eu', 'X-Paging': '' });
  });
});
