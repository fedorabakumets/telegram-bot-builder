/** @fileoverview Настоящая панель HTTP-ноды с локальной справкой операции и сохранением в данные узла. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import type { OperationTemplate } from '@shared/api-collections/types';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { operationResourceUrl } from '@/components/editor/api-collections/use-operation-guide';
import { AUTH_ME_QUERY_KEY } from '@/components/editor/header/hooks/use-auth-me-query';
import type { Variable } from '@/components/editor/inline-rich/types';
import { HttpRequestConfiguration } from './http-request-configuration';

/** Операция из тестового проекта, справка которой заранее лежит в кэше палитры. */
const source = { collectionId: '4bf74b2c-d704-4094-b932-c85ed90e0ea9', collectionTitle: 'Склад', method: 'POST' as const, path: '/items/{item.id}' };
const guide: OperationTemplate = { ...source, servers: [], parameters: [
  { name: 'text', in: 'query', type: 'string', required: true },
  { name: 'silent', in: 'query', type: 'boolean', required: false, showInitially: true },
  { name: 'X-Region', in: 'header', type: 'string', required: false, showInitially: true },
] };

/**
 * Показывает свойства ноды и применяет патчи так же, как редактор графа.
 * @param data - Сохранённые поля, в том числе из нод прежнего формата.
 * @param collection - Подключать ли типы полей из API-коллекции.
 * @param textVariables - Переменные сценария, доступные в списке панели.
 * @param parameters - Входные поля выбранной операции коллекции.
 * @returns Текущие данные ноды, поле URL и возможность повторно открыть панель.
 */
export function openUrlForm(data: Partial<Node['data']>, collection = true, textVariables?: Variable[], parameters = guide.parameters) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  /** Задаёт аккаунт локально, чтобы настоящая панель не запрашивала сессию при проверке редактирования URL. */
  cache.setQueryData(AUTH_ME_QUERY_KEY, { id: 1, firstName: 'Тестовый пользователь' });
  const operation = data.httpCollectionOperation ?? source;
  if (operation.collectionId) cache.setQueryData([operationResourceUrl(1, operation.collectionId, operation)],
    { ...guide, method: operation.method, path: operation.path, parameters });
  let node = nodeSchema.parse({ id: 'existing', type: 'http_request', position: { x: 0, y: 0 }, data: {
    ...(collection && { httpCollectionOperation: source }), httpRequestMethod: 'POST', ...data,
  } });
  const nodes = new Map<string, Node>();
  /** Возвращает свойства выбранной ноды с обновляемыми данными и реальными контролами. */
  function form() {
    return <QueryClientProvider client={cache}><HttpRequestConfiguration selectedNode={node} projectId={1} textVariables={textVariables}
      onNodeUpdate={(id, patch) => {
        if (id !== node.id) throw new Error('Панель попыталась изменить другую ноду');
        node = { ...node, data: { ...node.data, ...patch } };
        view.rerender(form());
      }} /></QueryClientProvider>;
  }
  let view = render(form());
  return {
    /** Возвращает полное поле URL из панели запроса. */
    url: () => screen.getByRole<HTMLInputElement>('textbox', { name: 'URL запроса' }),
    /** Читает исходные данные ноды перед генерацией бота. */
    data: () => node.data,
    /** Собирает пары из обоих сохранённых источников и учитывает каждое вхождение ключа. */
    pairs() {
      const inline = Array.from(new URL(node.data.httpRequestUrl!).searchParams);
      const saved: Array<{ /** Имя параметра таблицы. */ key: string; /** Литерал или шаблон. */ value: string }> =
        JSON.parse(node.data.httpRequestQueryParams || '[]');
      return [...inline, ...saved.map(({ key, value }) => [key, value])];
    },
    /** Сериализует узел и заново открывает его свойства. */
    reopen() {
      view.unmount();
      node = nodeSchema.parse(JSON.parse(JSON.stringify(node)));
      view = render(form());
    },
    /**
     * Переключает существующую панель на другой узел, как при выборе карточки на том же холсте.
     * @param id - Идентификатор выбранного узла.
     * @param initial - Исходные данные нового узла при первом открытии.
     */
    selectNode(id: string, initial: Partial<Node['data']> = {}) {
      nodes.set(node.id, node);
      node = nodes.get(id) ?? nodeSchema.parse({ id, type: 'http_request', position: { x: 0, y: 0 }, data: initial });
      view.rerender(form());
    },
  };
}

/**
 * Вызывает сгенерированный Python-обработчик с подменённым в памяти транспортом и возвращает точный адрес.
 * @param data - Настройки, сохранённые реальной формой запроса.
 * @returns URL, перехваченный до отправки сетевого запроса.
 */
export function capturedUrl(data: Node['data']): string {
  const renderer = [
    "import { readFileSync } from 'node:fs';",
    "import { generateHttpRequestFields, generateHttpRequestFromNode } from './lib/templates/http-request/http-request.renderer.ts';",
    "const node = JSON.parse(readFileSync(0, 'utf8'));",
    "process.stdout.write(JSON.stringify([generateHttpRequestFields() + '\\n' + generateHttpRequestFromNode(node)]));",
  ].join('\n');
  const node = nodeSchema.parse({ id: 'request', type: 'http_request', position: { x: 0, y: 0 }, data });
  const generated = execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', renderer], {
    input: JSON.stringify(node), encoding: 'utf8', timeout: 15_000,
  });
  const output = execFileSync(process.env.PYTHON || 'python', ['-X', 'utf8', resolve('lib/tests/fixtures/capture-http-collection-requests.py')], {
    input: generated, encoding: 'utf8', timeout: 10_000,
  });
  return JSON.parse(output)[0].url;
}
