/** @fileoverview Синхронизация полного адреса с полями пути и query-строками одной HTTP-ноды. */
import { useMemo, useRef } from 'react';
import type { Node } from '@shared/schema';
import { pairsToJson } from '../common/key-value-editor';
import { editHttpRequestQuery, editHttpRequestUrl, projectHttpRequestUrl } from './http-request-url-query';
import { editHttpPathParameter, readHttpPathParameters, reconcileHttpPathEdit, setHttpPathTokenVariable } from './http-request-path-model';

/** Данные ноды на момент начала редактирования адреса. */
interface AddressSource {
  /** Нода, которой принадлежит редактируемый адрес. */
  nodeId: string;
  /** Исходный адрес перед набором. */
  url: string;
  /** Исходные пары таблицы. */
  query: string;
  /** Исходная привязка token, чтобы промежуточный набор URL не терял назначение. */
  data: Node['data'];
}

/**
 * Отображает оба представления одного запроса и сохраняет правку одним обновлением ноды.
 * @param data - Исходные данные HTTP-запроса.
 * @param update - Сохранение изменившихся полей ноды.
 * @param nodeId - Идентификатор ноды, ограничивающий область черновика.
 * @returns Полный адрес, данные для таблицы и обработчики изменения.
 */
export function useHttpRequestAddress(data: Node['data'], update: (patch: Partial<Node['data']>) => void, nodeId: string) {
  const url = data.httpRequestUrl ?? '';
  const query = data.httpRequestQueryParams ?? '';
  const editOrigin = useRef<AddressSource | null>(null);
  const view = useMemo(() => projectHttpRequestUrl(url, query), [url, query]);
  const queryData = { ...data, httpRequestQueryParams: pairsToJson(view.rows) };

  /**
   * Включает ранее отключённый параметр, если пользователь явно добавил его в адрес.
   * @param patch - Поля, полученные из нового URL или команды cURL.
   * @param origin - Настройки до начала ручного редактирования адреса.
   */
  function applyAddress(patch: Partial<Node['data']>, origin = data) {
    if (patch.httpRequestUrl !== undefined) {
      const restore = origin !== data && origin.httpRequestPathTokenVariable && {
        httpRequestPathTokenVariable: origin.httpRequestPathTokenVariable,
        httpRequestPathTemplate: origin.httpRequestPathTemplate,
        httpRequestPathValues: origin.httpRequestPathValues,
      };
      patch = { ...patch, ...restore, ...reconcileHttpPathEdit(restore ? origin : data, patch.httpRequestUrl) };
    }
    const markers = data.httpRequestOmittedParameters;
    if (markers?.some(marker => marker.in === 'query')) {
      const next = projectHttpRequestUrl(patch.httpRequestUrl ?? url, patch.httpRequestQueryParams ?? query);
      const added = new Map<string, number>();
      for (const { key } of view.rows) added.set(key, (added.get(key) ?? 0) - 1);
      for (const { key } of next.rows) added.set(key, (added.get(key) ?? 0) + 1);
      const remaining = markers.filter(marker => {
        const count = added.get(marker.name) ?? 0;
        if (marker.in !== 'query' || count <= 0) return true;
        added.set(marker.name, count - 1);
        return false;
      });
      if (remaining.length !== markers.length) patch = { ...patch, httpRequestOmittedParameters: remaining };
    }
    update(patch);
  }

  /**
   * Вносит изменения таблицы в соответствующий источник параметров.
   * @param patch - Новые пары и метаданные видимости строк.
   */
  function updateQuery(patch: Partial<Node['data']>) {
    if (patch.httpRequestQueryParams === undefined) update(patch);
    else update({ ...patch, ...editHttpRequestQuery(url, query, patch.httpRequestQueryParams) });
  }

  return {
    url: view.url, queryData, updateQuery, applyAddress,
    pathParameters: readHttpPathParameters(data),
    editPath: (name: string, value: string) => update(editHttpPathParameter(data, name, value)),
    setTokenVariable: (name: string) => update(setHttpPathTokenVariable(data, name)),
    startEditing: () => { editOrigin.current = { nodeId, url, query, data }; },
    finishEditing: () => { editOrigin.current = null; },
    editUrl: (next: string) => {
      // Промежуточный хвост «&имя» не меняет источник подстановки переменных после завершения ввода.
      const origin = editOrigin.current?.nodeId === nodeId ? editOrigin.current : { url, query, data };
      applyAddress(editHttpRequestUrl(origin.url, origin.query, next), origin.data);
    },
  };
}
