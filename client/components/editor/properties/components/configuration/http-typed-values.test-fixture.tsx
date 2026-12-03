/** @fileoverview Форма параметров HTTP-ноды с настоящей схемой коллекции и сохранением в данные узла. */
import { fireEvent, render, screen } from '@testing-library/react';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { parseOpenApi } from '@shared/api-collections/parser';
import { resolveOperationTemplate } from '@shared/api-collections/operation-template';
import { HttpRequestParameters } from './http-request-parameters';

/** Пара из сохранённого массива query, которую читает генератор HTTP-запроса. */
interface SavedPair {
  /** Техническое имя параметра. */
  key: string;
  /** Сохранённое значение. */
  value: string;
}

/**
 * Открывает форму закреплённых полей операции и сохраняет каждое изменение штатной панели.
 * @param schemas - Имена полей и схемы того же формата, в котором их загружает автор коллекции.
 * @param values - Пары из уже сохранённой ноды, включая произвольные ручные поля.
 * @param location - Вкладка параметров или заголовков.
 * @param visibility - Закреплённые поля, необязательные параметры списка или обязательные строки.
 * @returns Доступ к сохранённым данным и повторному открытию формы.
 */
export function renderTypedForm(schemas: Record<string, Record<string, unknown>>, values: Record<string, string> = {},
    location: 'query' | 'header' = 'query', visibility: 'pinned' | 'optional' | 'required' = 'pinned') {
  const parameters = Object.entries(schemas).map(([name, schema]) => ({ name, in: location, schema, required: visibility === 'required' }));
  const pinned = visibility === 'pinned' ? parameters.map(({ name }) => ({ name, in: location })) : [];
  const operation = { parameters, 'x-botcraft-visible-fields': pinned };
  const { document } = parseOpenApi(JSON.stringify({ openapi: '3.1.0', info: { title: 'Склад', version: '1' },
    paths: { '/items': { get: operation } } }));
  const hints = resolveOperationTemplate(document, '/items', 'GET')!.parameters;
  const pairs = Object.entries(values).map(([key, value]) => ({ key, value }));
  const field = location === 'query' ? 'httpRequestQueryParams' : 'httpRequestHeaders';
  let data = nodeSchema.parse({ id: 'existing', type: 'http_request', position: { x: 0, y: 0 }, data: {
    ...(parameters.length > 0 && { httpCollectionOperation: { collectionTitle: 'Склад', method: 'GET', path: '/items' } }),
    [field]: pairs.length ? JSON.stringify(location === 'query' ? pairs : values) : '',
  } }).data;

  /**
   * Передаёт обновлённую ноду обратно в открытую форму, как это делает панель свойств.
   * @param patch - Поля, которые изменил пользователь.
   */
  function update(patch: Partial<Node['data']>) {
    data = { ...data, ...patch };
    view.rerender(form());
  }
  /**
   * Открывает стандартный редактор с подсказками из загруженной спецификации.
   * @returns Форма редактирования текущей ноды.
   */
  function form() {
    return <HttpRequestParameters location={location} data={data} parameterHints={hints} onUpdate={update} />;
  }
  let view = render(form());
  return {
    /** Читает отдельно сохранённый список видимых строк, исключённых из запроса. */
    omitted() { return data.httpRequestOmittedParameters ?? []; },
    /** Читает исходные строки сохранённого запроса без преобразования их значений. */
    values(): Record<string, string> {
      const raw = data[field];
      if (!raw) return {};
      if (location === 'header') return JSON.parse(raw);
      return Object.fromEntries((JSON.parse(raw) as SavedPair[]).map(({ key, value }) => [key, value]));
    },
    /** Повторно открывает свойства после сериализации узла. */
    reopen() {
      view.unmount();
      data = nodeSchema.parse({ id: 'existing', type: 'http_request', position: { x: 0, y: 0 },
        data: JSON.parse(JSON.stringify(data)) }).data;
      view = render(form());
    },
  };
}

/**
 * Вводит значение в именованное поле панели свойств.
 * @param name - Техническое имя параметра.
 * @param value - Ввод пользователя без преобразования типов.
 */
export function enterParameter(name: string, value: string) {
  fireEvent.change(screen.getByLabelText('Значение ' + name), { target: { value } });
}
