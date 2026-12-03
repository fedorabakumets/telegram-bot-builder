/** @fileoverview Проверки редактирования пути, восстановления параметров и границы кодирования переменных. */
import { describe, expect, it } from 'vitest';
import { renderHttpPath, renderHttpPathParts } from '@shared/http-request-path';
import { editHttpPathParameter, readHttpPathParameters, reconcileHttpPathEdit } from './http-request-path-model';

/** Собирает ручную ноду с одним явно введённым значением. */
function bind(url: string, name: string, value: string) {
  const data = { httpRequestUrl: url };
  return { ...data, ...editHttpPathParameter(data, name, value) };
}

describe('параметры пути HTTP-ноды', () => {
  it('находит поля только в пути старого абсолютного адреса, убирая повторы', () => {
    const data = { httpRequestUrl: 'https://{account}:{port}/bot{token}/items/{item-id}/{item.id}/{token}?q={q}#h-{anchor}' };
    expect(readHttpPathParameters(data)).toEqual([
      { name: 'token', value: '' }, { name: 'item-id', value: '' }, { name: 'item.id', value: '' },
    ]);
    expect(readHttpPathParameters({ httpRequestUrl: '//{server}/p/{id}?v={q}' })).toEqual([{ name: 'id', value: '' }]);
    expect(readHttpPathParameters({ httpRequestUrl: 'https://{domain}:5000?x={q}' })).toEqual([]);
    expect(editHttpPathParameter(data, 'account', 'test')).toEqual({});
  });

  it('кодирует ровно значение и сохраняет весь остальной адрес побайтно', () => {
    const start = 'https://{host}/s%2fc/{ключ}?x=%7Bother%7D&flag#anchor';
    const value = 'Ab:12/ёж ?&=#%+';
    const node = bind(start, 'ключ', value);
    expect(node.httpRequestUrl).toBe('https://{host}/s%2fc/Ab:12%2F%D1%91%D0%B6%20%3F%26%3D%23%25%2B?x=%7Bother%7D&flag#anchor');
    expect(node.httpRequestPathTemplate).toBe('/s%2fc/{ключ}');
    expect(readHttpPathParameters(node)).toEqual([{ name: 'ключ', value }]);
  });

  it('заменяет любое число повторов и оставляет незаполненные имена в относительном пути', () => {
    const a = bind('rooms/{room-id}/items/{room-id}-{item.id}', 'room-id', '1/3');
    const b = { ...a, ...editHttpPathParameter(a, 'item.id', 'v-{items[0].id}') };
    expect(b.httpRequestUrl).toBe('rooms/1%2F3/items/1%2F3-v-{items[0].id}');
    expect(readHttpPathParameters(b)).toEqual([
      { name: 'room-id', value: '1/3' }, { name: 'item.id', value: 'v-{items[0].id}' },
    ]);
    const c = { ...b, ...editHttpPathParameter(b, 'room-id', '') };
    expect(c.httpRequestUrl).toBe('rooms/{room-id}/items/{room-id}-v-{items[0].id}');
    expect(c.httpRequestPathValues).toEqual([{ name: 'item.id', value: 'v-{items[0].id}' }]);
  });

  it('отличает переменные из введённых значений от исходных мест подстановки', () => {
    const a = bind('/{first}/{second}', 'first', '{first}');
    expect(a.httpRequestUrl).toBe('/{first}/{second}');
    expect(a.httpRequestPathValues).toEqual([{ name: 'first', value: '{first}' }]);
    const parts = renderHttpPathParts('/{first}/{second}', [{ name: 'first', value: 'a/{item.name}:{list[-1]}' }]);
    expect(parts.filter(p => p.variable).map(p => p.text)).toEqual(['{item.name}', '{list[-1]}']);
    expect(parts.map(p => p.text).join('')).toBe('/a%2F{item.name}:{list[-1]}/{second}');
    expect(renderHttpPath('/{id}/{another}', [{ name: 'id', value: '{another}' }, { name: 'another', value: '42' }]))
      .toBe('/{another}/42');
  });

  it('сохраняет привязку при изменении сервера, query или фрагмента и необязательных метаполях', () => {
    const a = bind('https://server/path/{id}?x=3#f', 'id', '42');
    expect(reconcileHttpPathEdit(a, 'https://other/path/42?x=5#other')).toEqual({});
    expect(reconcileHttpPathEdit({ httpRequestUrl: '/old/{id}' }, '/new/{other}')).toEqual({});
  });

  it('понимает однозначную прямую правку прежнего значения с неизменными частями маршрута', () => {
    const a = bind('/bot{token}/sendMessage', 'token', 'AAA');
    expect(reconcileHttpPathEdit(a, '/botBBB:12/sendMessage')).toEqual({
      httpRequestPathValues: [{ name: 'token', value: 'BBB:12' }],
    });
    const repeated = bind('/ids/{id}/{id}', 'id', '1');
    expect(reconcileHttpPathEdit(repeated, '/ids/a%2Fb/a%2Fb')).toEqual({ httpRequestPathValues: [{ name: 'id', value: 'a/b' }] });
    expect(reconcileHttpPathEdit(repeated, '/ids/1/2')).toEqual({ httpRequestPathTemplate: '', httpRequestPathValues: [] });
  });

  it('сбрасывает прежние значения при смене маршрута и читает имена из нового шаблона', () => {
    const a = bind('/users/{id}', 'id', '41');
    for (const url of ['/orders/41', '/users/{other}', '/users/41/edit', '/users/%xx', '/users/{id}']) {
      const patch = reconcileHttpPathEdit(a, url);
      expect(patch).toEqual({ httpRequestPathTemplate: '', httpRequestPathValues: [] });
      expect(readHttpPathParameters({ ...a, ...patch, httpRequestUrl: url })).toEqual(readHttpPathParameters({ httpRequestUrl: url }));
    }
    const ambiguous = bind('/{x}-{y}/edit', 'x', 'old');
    expect(reconcileHttpPathEdit(ambiguous, '/new-{y}/edit')).toEqual({ httpRequestPathTemplate: '', httpRequestPathValues: [] });
    expect(reconcileHttpPathEdit(bind('/{id}', 'id', 'home'), '/settings')).toEqual({ httpRequestPathTemplate: '', httpRequestPathValues: [] });
  });

  it('игнорирует устаревшие метаданные при открытии и применяет новый путь при вводе', () => {
    const old = bind('/old/{id}', 'id', '42');
    const node = { ...old, httpRequestUrl: '/other/{next}?q={id}' };
    expect(readHttpPathParameters(node)).toEqual([{ name: 'next', value: '' }]);
    expect(editHttpPathParameter(node, 'id', 'do-not-apply')).toEqual({});
    expect(editHttpPathParameter(node, 'next', 'ok')).toEqual({
      httpRequestUrl: '/other/ok?q={id}', httpRequestPathTemplate: '/other/{next}', httpRequestPathValues: [{ name: 'next', value: 'ok' }],
    });
    expect(readHttpPathParameters({ ...old, httpRequestUrl: '/literal' })).toEqual([]);
  });

  it('восстанавливает значения старой коллекции по маршруту, сохраняет основание и ещё не заполненные поля', () => {
    const source = { collectionTitle: 'Склад', method: 'GET' as const, path: '/bot{token}/items/{item-id}/{item-id}' };
    const old = { httpCollectionOperation: source, httpRequestUrl: 'https://{region}/base/v1/bot{token}/items/123/123?q={q}#h' };
    expect(readHttpPathParameters(old)).toEqual([{ name: 'token', value: '' }, { name: 'item-id', value: '123' }]);
    expect(editHttpPathParameter(old, 'token', 'test')).toEqual({
      httpRequestUrl: 'https://{region}/base/v1/bottest/items/123/123?q={q}#h',
      httpRequestPathTemplate: '/base/v1/bot{token}/items/{item-id}/{item-id}',
      httpRequestPathValues: [{ name: 'token', value: 'test' }, { name: 'item-id', value: '123' }],
    });
    expect(reconcileHttpPathEdit(old, old.httpRequestUrl.replace('123/123', '8/8'))).toEqual({
      httpRequestPathTemplate: '/base/v1/bot{token}/items/{item-id}/{item-id}', httpRequestPathValues: [{ name: 'item-id', value: '8' }],
    });
  });

  it('отказывается угадывать старое значение после сброса, при несовпадении маршрута или разных повторениях', () => {
    const source = { collectionTitle: 'Склад', method: 'GET' as const, path: '/items/{id}/{id}' };
    for (const pathname of ['/orders/a/a', '/items/a/b', '/items/%7Bvar%7D/%7Bvar%7D', '/items/a/a/another']) {
      expect(readHttpPathParameters({ httpCollectionOperation: source, httpRequestUrl: pathname })).toEqual([]);
    }
    const old = { httpCollectionOperation: source, httpRequestUrl: '/items/42/42', httpRequestPathTemplate: '' };
    expect(readHttpPathParameters(old)).toEqual([]);
    expect(readHttpPathParameters({ httpRequestUrl: '/items/42/42' })).toEqual([]);
    expect(readHttpPathParameters({ httpCollectionOperation: { ...source, path: '/{id}' }, httpRequestUrl: '/unrelated' })).toEqual([]);
  });
});
