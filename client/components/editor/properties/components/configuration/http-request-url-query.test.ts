/** @fileoverview Проверки редактирования HTTP-адреса и параметров без изменения транспортного формата. */
import { describe, expect, it } from 'vitest';
import { editHttpRequestQuery, editHttpRequestUrl, projectHttpRequestUrl } from './http-request-url-query';

/** Собирает таблицу редактора из пар в порядке их ввода. */
function rows(...pairs: string[][]) {
  return JSON.stringify(pairs.map(([key, value]) => ({ key, value })));
}

/** Проецирует сохранённые поля ноды как после повторного открытия редактора. */
function reopen(patch: ReturnType<typeof editHttpRequestUrl>) {
  return projectHttpRequestUrl(patch.httpRequestUrl, patch.httpRequestQueryParams);
}

describe('редактируемый URL HTTP-ноды', () => {
  it('сохраняет вставленный адрес побайтно и разбирает обычные и повторяющиеся строки', () => {
    const url = '/{путь}?a=%2f+%2B&a=&flag&escaped=%7Bid%7D&sig=X%3Dy%26Z&&#x?f=no';
    const patch = editHttpRequestUrl('', '', url);
    expect(patch).toEqual({ httpRequestUrl: url, httpRequestQueryParams: '' });
    expect(reopen(patch)).toEqual({ url, rows: JSON.parse(rows(
      ['a', '/ +'], ['a', ''], ['flag', ''], ['escaped', '{id}'], ['sig', 'X=y&Z'],
    )) });
  });

  it('обновляет часть raw-пары, сохраняя исходное кодирование соседей, флаг и фрагмент', () => {
    const url = '/p?%61=%2f+%2B&flag&bad=%xx&b=%7Bx%7D#frag';
    const result = editHttpRequestQuery(url, '', rows(['a', 'раз +&=%'], ['flag', ''], ['bad', '%xx'], ['b', '{x}']));
    expect(result.httpRequestUrl).toBe('/p?%61=раз+%2B%26%3D%25&flag&bad=%xx&b=%7Bx%7D#frag');
    expect(result.httpRequestQueryParams).toBe('');
  });

  it('показывает все реальные источники и не записывает их повторно в таблицу', () => {
    const url = '/p?a=raw&flag#anchor';
    const saved = rows(['a', 'older'], ['a', '{value}'], ['draft', '']);
    const view = projectHttpRequestUrl(url, saved);
    expect(view.url).toBe('/p?a=raw&flag&a={value}&draft=#anchor');
    expect(view.rows).toHaveLength(5);
    expect(editHttpRequestQuery(url, saved, JSON.stringify(view.rows))).toEqual({ httpRequestUrl: url, httpRequestQueryParams: saved });
  });

  it('передаёт добавленное поле после существующего и сохраняет порядок одинаковых ключей', () => {
    const saved = rows(['a', '1']);
    const append = editHttpRequestUrl('/p', saved, '/p?a=1&b=2#f');
    expect(append).toEqual({ httpRequestUrl: '/p#f', httpRequestQueryParams: rows(['a', '1'], ['b', '2']) });
    for (const address of ['/p?a=1&a=2', '/p?a=1&b=2&a=3#f', '/p?a=1&flag#f', '/p?b=3&a=1', '/p?&a=1&b=2']) {
      expect(reopen(editHttpRequestUrl('/p', saved, address)).url).toBe(address);
    }
  });

  it('сохраняет переменную табличной при добавлении поля в адрес и принимает отсутствующее совпадение', () => {
    const saved = rows(['a', '{value}']);
    expect(editHttpRequestUrl('/p', saved, '/p?a={value}&b=2')).toEqual({
      httpRequestUrl: '/p', httpRequestQueryParams: rows(['a', '{value}'], ['b', '2']),
    });
    const replaced = editHttpRequestUrl('/p?flag', saved, '/next?new&x=3&x=2');
    expect(replaced).toEqual({ httpRequestUrl: '/next?new&x=3&x=2', httpRequestQueryParams: '' });
  });

  it('не раскрывает затенённые значения старой таблицы и сохраняет тип при правке соседнего параметра', () => {
    const saved = rows(['a', 'скрыто'], ['b', '2'], ['a', '{value}']);
    const patch = editHttpRequestUrl('/x?flag%20name', saved, '/x?flag%20name&a={value}&b=3&c=4');
    expect(reopen(patch).url).toBe('/x?flag%20name&a={value}&b=3&c=4');
    expect(JSON.parse(patch.httpRequestQueryParams)).toContainEqual({ key: 'a', value: 'скрыто' });
  });

  it('различает совпадающие пары из адреса и таблицы по позиции редактируемой ячейки', () => {
    const saved = rows(['a', '{v}']);
    const patch = editHttpRequestQuery('/x?a=%7Bv%7D', saved, rows(['a', '{v}'], ['a', 'таблица']));
    expect(patch).toEqual({ httpRequestUrl: '/x?a=%7Bv%7D', httpRequestQueryParams: rows(['a', 'таблица']) });
    const raw = editHttpRequestQuery('/x?a=%7Bv%7D', saved, rows(['a', 'адрес'], ['a', '{v}']));
    expect(raw).toEqual({ httpRequestUrl: '/x?a=адрес', httpRequestQueryParams: saved });
  });

  it('сохраняет порядок при перестановке, добавлении и удалении повторяющихся параметров', () => {
    const initial = '/p?t=2&t=3';
    const address = '/x?t=3&t=4&t=2&a={var}#old';
    const edited = editHttpRequestUrl(initial, rows(['a', '{var}']), address);
    expect(reopen(edited).url).toBe(address);
    const removed = editHttpRequestQuery(edited.httpRequestUrl, edited.httpRequestQueryParams, rows(['t', '3'], ['t', '2'], ['a', '{var}']));
    expect(reopen(removed).url).toBe('/x?t=3&t=2&a={var}#old');
  });

  it('передаёт новый повтор из редактора пар без восстановления затенённого старого значения', () => {
    const saved = rows(['a', 'старое'], ['b', '2'], ['a', '1'], ['', '']);
    const updated = rows(['flag', ''], ['a', 'старое'], ['b', '2'], ['a', '1'], ['a', '3']);
    const patch = editHttpRequestQuery('/p?flag#x', saved, updated);
    expect(reopen(patch).url).toBe('/p?flag&a=1&b=2&a=3#x');
    const second = editHttpRequestQuery('/p', rows(['a', '1']), rows(['a', '1'], ['a', '2']));
    expect(reopen(second).url).toBe('/p?a=1&a=2');
    expect(editHttpRequestQuery(second.httpRequestUrl, second.httpRequestQueryParams, rows(['a', '2']))).toEqual({
      httpRequestUrl: '/p', httpRequestQueryParams: rows(['a', '2']),
    });
  });

  it('оставляет JSON-значения и типы старого словаря в таблице при правке пути и соседнего поля', () => {
    const saved = JSON.stringify({ filter: { word: '{v}' }, yes: true, count: 2, empty: null }, null, 2);
    const full = projectHttpRequestUrl('/a?x=%7Bv%7D#old', saved).url;
    expect(full).toContain('filter=%7B%22word%22%3A%22{v}%22%7D');
    const path = editHttpRequestUrl('/a?x=%7Bv%7D#old', saved, full.replace('/a?', '/b?').replace('#old', '#new'));
    expect(path).toEqual({ httpRequestUrl: '/b?x=%7Bv%7D#new', httpRequestQueryParams: saved });
    const neighbor = editHttpRequestUrl(path.httpRequestUrl, saved, reopen(path).url.replace('x=%7Bv%7D', 'x=ok'));
    expect(neighbor.httpRequestQueryParams).toBe(saved);
  });

  it('сохраняет явно набранные закодированные скобки и знак плюс как литералы', () => {
    const saved = rows(['a', '{token}'], ['b', 'x y']);
    const address = '/p?a=%7Btoken%7D&b=x%20y';
    const patch = editHttpRequestUrl('/p', saved, address);
    expect(patch).toEqual({ httpRequestUrl: address, httpRequestQueryParams: '' });
    expect(reopen(editHttpRequestUrl('/p', '', '/p?%2B=%2B+%25')).rows).toEqual([{ key: '+', value: '+ %' }]);
  });

  it('оставляет динамическое выражение таблицы отдельным и разрешает править пары внутри URL', () => {
    const patch = editHttpRequestQuery('/p?flag#x', '{query}', rows(['flag', ''], ['q', 'a&b']));
    expect(patch).toEqual({ httpRequestUrl: '/p?flag&q=a%26b#x', httpRequestQueryParams: '{query}' });
    expect(editHttpRequestUrl(patch.httpRequestUrl, '{query}', '/p?x=3')).toEqual({ httpRequestUrl: '/p?x=3', httpRequestQueryParams: '{query}' });
  });

  it('даёт вводить черновик с пустым именем и кодирует компоненты отдельно перед фрагментом', () => {
    const saved = rows(['', '']);
    expect(projectHttpRequestUrl('/p#h', saved)).toEqual({ url: '/p#h', rows: [{ key: '', value: '' }] });
    const patch = editHttpRequestQuery('/p#h', saved, rows(['что&=?', 'ёж {parts[0].name} +%#']));
    expect(reopen(patch).url).toBe('/p?что%26%3D%3F=ёж+{parts[0].name}+%2B%25%23#h');
    const cleared = editHttpRequestQuery('/p?a=old', '', rows(['', 'old']));
    expect(cleared).toEqual({ httpRequestUrl: '/p', httpRequestQueryParams: rows(['', 'old']) });
  });

  it('различает пустой вопросительный знак и пустое значение, не добавляет строки за #', () => {
    const saved = rows(['a', '']);
    expect(editHttpRequestUrl('/p?#old', saved, '/q?a=#new')).toEqual({ httpRequestUrl: '/q?#new', httpRequestQueryParams: saved });
    expect(reopen(editHttpRequestUrl('/x', saved, '')).url).toBe('');
    expect(projectHttpRequestUrl('/x#?ignore=1', '').rows).toEqual([]);
    expect(editHttpRequestQuery('/x?a=1', saved, 'не JSON')).toEqual({ httpRequestUrl: '/x?a=1', httpRequestQueryParams: saved });
  });
});
