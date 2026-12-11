/** @fileoverview Двустороннее редактирование URL и query-пар с сохранением их исходной записи. */
import { dissect, table, segment, join, effective, splitNewDuplicates } from './http-request-url-query-parts';
import type { Part } from './http-request-url-query-parts';
export type { UrlQueryPair } from './http-request-url-query-parts';

/**
 * Отдаёт адрес и строки с учётом порядка и источника каждого параметра.
 * @param url - Адрес из настроек ноды.
 * @param query - Сохранённая таблица или выражение.
 * @returns Полный URL и строки формы, включая незаполненные.
 */
export function projectHttpRequestUrl(url: string, query: string) {
  const base = dissect(url);
  const saved = table(query) ?? [];
  const segments = [...base.parts.map(p => p.raw!), ...effective(saved).map(p => segment(p))];
  return { url: join(base, segments), rows: [...base.parts.filter(p => p.raw), ...saved].map(({ key, value }) => ({ key, value })) };
}

/**
 * Сопоставляет строки по исходной записи, содержимому и имени, учитывая переименование в форме.
 * @param before - Прежние пары с информацией об их источнике.
 * @param after - Новые строки либо фрагменты введённого URL.
 * @returns Соответствие новой пары прежней.
 */
function match(before: Part[], after: Part[]) {
  const matched = new Map<Part, Part>();
  const taken = new Set<Part>();
  const identities = [(p: Part) => JSON.stringify([p.key, p.value]), (p: Part) => p.key];
  if (after.some(p => p.raw !== undefined)) identities.unshift(p => p.raw ?? segment(p));
  for (const id of identities) {
    const byId = new Map<string, Part[]>();
    for (let i = before.length - 1; i >= 0; i--) {
      const part = before[i];
      if (taken.has(part)) continue;
      const key = id(part);
      if (!byId.has(key)) byId.set(key, []);
      byId.get(key)!.push(part);
    }
    for (const part of after) {
      if (matched.has(part)) continue;
      const prior = byId.get(id(part))?.pop();
      if (prior) { matched.set(part, prior); taken.add(prior); }
    }
  }
  if (before.length === after.length) after.forEach((p, i) => {
    if (!matched.has(p) && !taken.has(before[i])) matched.set(p, before[i]);
  });
  return matched;
}

/**
 * Не переписывает старый формат, пока его состав и значения совпадают.
 * @param previous - Исходная запись таблицы.
 * @param before - Прежний состав либо неопределённое динамическое выражение.
 * @param after - Обновлённые строки.
 * @returns Сериализованные данные ноды.
 */
function storedQuery(previous: string, before: Part[] | undefined, after: Part[]) {
  if (!before || (before.length === after.length && after.every((p, i) => p.key === before[i].key && p.value === before[i].value))) return previous;
  return after.length ? JSON.stringify(after.map(({ key, value, stored }) => ({ key, value: stored === undefined ? value : stored }))) : '';
}

/**
 * Сохраняет полный адрес в штатные поля ноды с соблюдением порядка введённых параметров.
 * @param previousUrl - Адрес в начале редактирования.
 * @param previousQuery - Таблица в начале редактирования.
 * @param fullUrl - Полный URL после ввода.
 * @returns Адрес с исходным префиксом параметров и таблица для оставшегося суффикса.
 */
export function editHttpRequestUrl(previousUrl: string, previousQuery: string, fullUrl: string) {
  const base = dissect(previousUrl), next = dissect(fullUrl), saved = table(previousQuery);
  const visible = effective(saved ?? []);
  const raw = base.parts.map(p => p.raw!);
  const moved = { ...base, path: next.path, hash: next.hash };
  if (join(moved, [...raw, ...visible.map(p => segment(p))]) === fullUrl) {
    return { httpRequestUrl: join(moved, raw), httpRequestQueryParams: previousQuery };
  }
  const matched = match([...base.parts.filter(p => p.raw), ...visible], next.parts);
  let start = next.parts.length;
  const names = new Set<string>();
  const firstTable = next.parts.findIndex(p => matched.has(p) && matched.get(p)!.raw === undefined);
  // Транспорт дописывает словарь в конец URL. Только неповторяющийся суффикс можно хранить в таблице.
  while (firstTable >= 0 && start > firstTable) {
    const p = next.parts[start - 1];
    if (!p.key || names.has(p.key) || matched.get(p)?.raw !== undefined || segment(p) !== p.raw) break;
    names.add(p.key);
    start--;
  }
  // Один пустой сегмент кодируется как голое «?». Первая настоящая пара закрепляет начальный «&».
  if (start === 1 && next.parts[0].raw === '' && start < next.parts.length) start++;
  const groups = new Map<string, Part[]>();
  for (const row of saved ?? []) {
    if (!groups.has(row.key)) groups.set(row.key, []);
    groups.get(row.key)!.push(row);
  }
  const structured = next.parts.slice(start).flatMap(p => {
    const old = matched.get(p);
    return [...(old ? groups.get(old.key)?.slice(0, -1) ?? [] : []).map(row => ({ ...row, key: p.key })),
      { ...p, stored: old?.value === p.value ? old.stored : p.value }];
  });
  const prefix = next.parts.slice(0, start).map(p => p.raw!);
  return { httpRequestUrl: join(next, prefix), httpRequestQueryParams: storedQuery(previousQuery, saved, structured.concat(groups.get('') ?? [])) };
}

/**
 * Применяет правку формы к её прежнему источнику с сохранением экранирования нетронутых фрагментов.
 * @param previousUrl - Исходный адрес.
 * @param previousQuery - Исходные параметры ноды.
 * @param nextQuery - Все строки из формы после сохранения правки.
 * @returns Поля ноды для атомарного сохранения.
 */
export function editHttpRequestQuery(previousUrl: string, previousQuery: string, nextQuery: string) {
  const base = dissect(previousUrl), saved = table(previousQuery), after = table(nextQuery);
  if (!after) return { httpRequestUrl: previousUrl, httpRequestQueryParams: previousQuery };
  const previous = [...base.parts.filter(p => p.raw), ...(saved ?? [])];
  // При редактировании ячейки её позиция различает даже две пары с одинаковыми именем и значением.
  const matched = previous.length === after.length ? new Map(after.map((p, i) => [p, previous[i]])) : match(previous, after);
  const raw = new Map<Part, string>();
  const changedNames = new Set<Part>();
  const added: string[] = [], structured: Part[] = [];
  for (const p of after) {
    const old = matched.get(p);
    if (old?.raw !== undefined && (p.key || !old.key || !saved)) raw.set(old, segment(p, old));
    else if (!saved) { if (p.key) added.push(segment(p)); }
    else {
      const row = { ...p, stored: old && old.value === p.value ? old.stored : p.stored };
      structured.push(row);
      if (p.key !== old?.key) changedNames.add(row);
    }
  }
  const segments = base.parts.flatMap(p => !p.raw ? [''] : raw.has(p) ? [raw.get(p)!] : []);
  const split = splitNewDuplicates(structured, changedNames);
  return { httpRequestUrl: join(base, [...segments, ...added, ...split.segments]), httpRequestQueryParams: storedQuery(previousQuery, saved, split.rows) };
}
